import React, { useRef, useState, useEffect } from 'react';
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    Maximize,
    Settings,
    SkipForward,
    SkipBack,
    BookOpen
} from 'lucide-react';
import type { Lesson, VideoConfig } from '../types/course';
import { formatDuration } from '../utils/courseQueries';

/**
 * Check if lesson has video content (either embed code or direct URL)
 */
function hasVideoContent(lesson: Lesson): boolean {
    if (lesson.video_config) {
        return !!(lesson.video_config.embedCode || lesson.video_config.directUrl);
    }
    return !!lesson.video_url;
}

/**
 * Check if lesson uses embed code (Wistia, YouTube iframe, etc.)
 */
function usesEmbedCode(lesson: Lesson): boolean {
    return !!(lesson.video_config?.embedCode);
}

/**
 * Extract video URL from video_config JSONB (for direct video playback)
 */
function getVideoUrl(lesson: Lesson): string | null {
    if (lesson.video_config) {
        const config = lesson.video_config;

        // Return directUrl if available
        if (config.directUrl) {
            return config.directUrl;
        }

        // Provider-specific URL construction (for direct video, not embeds)
        switch (config.provider) {
            case 'bunny':
                if (config.videoId && config.libraryId) {
                    return `https://iframe.mediadelivery.net/embed/${config.libraryId}/${config.videoId}`;
                }
                break;
            case 'youtube':
                if (config.videoId) {
                    return `https://www.youtube.com/embed/${config.videoId}`;
                }
                break;
            case 'vimeo':
                if (config.videoId) {
                    return `https://player.vimeo.com/video/${config.videoId}`;
                }
                break;
        }
    }

    // Fallback to legacy video_url
    return lesson.video_url || null;
}

/**
 * Get poster/thumbnail URL from video config
 */
function getPosterUrl(lesson: Lesson): string | undefined {
    if (lesson.video_config?.posterUrl) {
        return lesson.video_config.posterUrl;
    }
    return lesson.video_thumbnail_url || undefined;
}

interface LessonPlayerProps {
    lesson: Lesson;
    onProgressUpdate?: (currentTime: number, duration: number) => void;
    onComplete?: () => void;
    initialPosition?: number; // Resume position in seconds
    className?: string;
}

/**
 * Wistia Player Component
 * Loads Wistia scripts and initializes the player
 */
const WistiaPlayer: React.FC<{ lesson: Lesson; className?: string }> = ({ lesson, className = '' }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!lesson.video_config?.videoId) return;

        const videoId = lesson.video_config.videoId;

        // Load Wistia player script
        const loadWistiaScript = () => {
            return new Promise<void>((resolve) => {
                // Check if script already exists
                if (document.querySelector('script[src*="fast.wistia.com/assets/external/E-v1.js"]')) {
                    resolve();
                    return;
                }

                const script = document.createElement('script');
                script.src = 'https://fast.wistia.com/assets/external/E-v1.js';
                script.async = true;
                script.onload = () => resolve();
                document.head.appendChild(script);
            });
        };

        // Initialize Wistia player
        const initPlayer = async () => {
            await loadWistiaScript();

            if (containerRef.current) {
                // Clear container
                containerRef.current.innerHTML = '';

                // Create Wistia embed div
                const embedDiv = document.createElement('div');
                embedDiv.className = `wistia_embed wistia_async_${videoId} videoFoam=true`;
                embedDiv.style.width = '100%';
                embedDiv.style.height = '100%';
                containerRef.current.appendChild(embedDiv);

                // Initialize Wistia
                if ((window as any)._wq) {
                    (window as any)._wq.push({
                        id: videoId,
                        onReady: () => {
                            setIsLoading(false);
                        }
                    });
                } else {
                    setIsLoading(false);
                }
            }
        };

        initPlayer();

        // Cleanup
        return () => {
            if (containerRef.current) {
                containerRef.current.innerHTML = '';
            }
        };
    }, [lesson.video_config?.videoId]);

    return (
        <div className={`bg-[#1E1E1E] rounded-xl md:rounded-2xl overflow-hidden border border-[#2A2A2A] ${className}`}>
            <div className="relative aspect-video bg-black">
                {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0D47A1]"></div>
                    </div>
                )}
                <div ref={containerRef} className="w-full h-full" />
            </div>
        </div>
    );
};

const LessonPlayer: React.FC<LessonPlayerProps> = ({
    lesson,
    onProgressUpdate,
    onComplete,
    initialPosition = 0,
    className = ''
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [currentSpeed, setCurrentSpeed] = useState(1.0);
    const [showSpeedMenu, setShowSpeedMenu] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [hasCompletedThreshold, setHasCompletedThreshold] = useState(false);

    // Set initial position when lesson changes
    useEffect(() => {
        if (videoRef.current && initialPosition > 0) {
            videoRef.current.currentTime = initialPosition;
        }
    }, [lesson.id, initialPosition]);

    // Handle play/pause
    const togglePlayPause = () => {
        if (videoRef.current) {
            if (isPlaying) {
                videoRef.current.pause();
            } else {
                videoRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    // Handle mute
    const toggleMute = () => {
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    // Handle speed change
    const handleSpeedChange = (speed: number) => {
        if (videoRef.current) {
            videoRef.current.playbackRate = speed;
        }
        setCurrentSpeed(speed);
        setShowSpeedMenu(false);
    };

    // Handle skip forward
    const skipForward = () => {
        if (videoRef.current) {
            videoRef.current.currentTime = Math.min(
                videoRef.current.currentTime + 10,
                videoRef.current.duration
            );
        }
    };

    // Handle skip backward
    const skipBackward = () => {
        if (videoRef.current) {
            videoRef.current.currentTime = Math.max(
                videoRef.current.currentTime - 10,
                0
            );
        }
    };

    // Handle fullscreen
    const toggleFullscreen = () => {
        if (videoRef.current) {
            if (document.fullscreenElement) {
                document.exitFullscreen();
            } else {
                videoRef.current.requestFullscreen();
            }
        }
    };

    // Handle time update
    const handleTimeUpdate = () => {
        if (videoRef.current) {
            const current = videoRef.current.currentTime;
            const dur = videoRef.current.duration;

            setCurrentTime(current);
            setDuration(dur);

            // Call progress update callback
            if (onProgressUpdate) {
                onProgressUpdate(current, dur);
            }

            // Check if reached 90% threshold for completion
            if (!hasCompletedThreshold && dur > 0 && (current / dur) >= 0.9) {
                setHasCompletedThreshold(true);
                if (onComplete) {
                    onComplete();
                }
            }
        }
    };

    // Handle metadata loaded
    const handleLoadedMetadata = () => {
        if (videoRef.current) {
            setDuration(videoRef.current.duration);
        }
    };

    // Handle seek
    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        if (videoRef.current) {
            const rect = e.currentTarget.getBoundingClientRect();
            const pos = (e.clientX - rect.left) / rect.width;
            videoRef.current.currentTime = pos * videoRef.current.duration;
        }
    };

    const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

    // Check if lesson has video content
    if (!hasVideoContent(lesson)) {
        return (
            <div className={`bg-black rounded-xl overflow-hidden flex items-center justify-center aspect-video ${className}`}>
                <div className="text-center p-8">
                    <BookOpen className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                    <p className="text-[#B0B0B0]">No video available for this lesson</p>
                    {lesson.article_content && (
                        <p className="text-[#808080] text-sm mt-2">This lesson contains article content</p>
                    )}
                </div>
            </div>
        );
    }

    // If lesson uses embed code (Wistia, YouTube, etc.)
    if (usesEmbedCode(lesson) && lesson.video_config?.embedCode && lesson.video_config?.videoId) {
        return <WistiaPlayer lesson={lesson} className={className} />;
    }

    // Otherwise, use direct video URL with custom controls
    const videoUrl = getVideoUrl(lesson);
    const posterUrl = getPosterUrl(lesson);

    if (!videoUrl) {
        return (
            <div className={`bg-black rounded-xl overflow-hidden flex items-center justify-center aspect-video ${className}`}>
                <div className="text-center p-8">
                    <BookOpen className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                    <p className="text-[#B0B0B0]">No video available for this lesson</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`bg-[#1E1E1E] rounded-xl md:rounded-2xl overflow-hidden border border-[#2A2A2A] ${className}`}>
            <div className="relative aspect-video group bg-black">
                {/* Video Element */}
                <video
                    ref={videoRef}
                    className="w-full h-full object-contain"
                    onClick={togglePlayPause}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    poster={posterUrl}
                    playsInline
                >
                    <source src={videoUrl} type="video/mp4" />
                    Your browser does not support the video tag.
                </video>

                {/* Player Controls Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 md:group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-300">
                    <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 md:p-6 space-y-2 md:space-y-3">
                        {/* Progress Bar */}
                        <div className="relative">
                            <div
                                className="h-1 bg-white/20 rounded-full overflow-hidden backdrop-blur-sm cursor-pointer"
                                onClick={handleSeek}
                            >
                                <div
                                    className="h-full bg-[#0D47A1]"
                                    style={{ width: `${progressPercentage}%` }}
                                />
                            </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-4">
                                <button
                                    onClick={skipBackward}
                                    className="p-1.5 sm:p-2 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors hidden sm:block"
                                >
                                    <SkipBack className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </button>

                                <button
                                    onClick={togglePlayPause}
                                    className="p-2 sm:p-2.5 md:p-3 hover:bg-white/10 active:bg-white/10 rounded-full transition-colors"
                                >
                                    {isPlaying ? (
                                        <Pause className="w-5 h-5 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
                                    ) : (
                                        <Play className="w-5 h-5 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white ml-0.5" />
                                    )}
                                </button>

                                <button
                                    onClick={skipForward}
                                    className="p-1.5 sm:p-2 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors hidden sm:block"
                                >
                                    <SkipForward className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </button>

                                <button
                                    onClick={toggleMute}
                                    className="p-1.5 sm:p-2 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors"
                                >
                                    {isMuted ? (
                                        <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                    ) : (
                                        <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                    )}
                                </button>

                                <div className="text-white text-xs sm:text-sm font-medium hidden sm:block">
                                    {formatDuration(Math.floor(currentTime))} / {formatDuration(Math.floor(duration))}
                                </div>
                            </div>

                            <div className="flex items-center space-x-1 sm:space-x-2">
                                {/* Speed Control */}
                                <div className="relative">
                                    <button
                                        onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                                        className="px-2 py-1 sm:px-3 sm:py-1.5 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors text-white text-xs sm:text-sm font-medium"
                                    >
                                        {currentSpeed}x
                                    </button>
                                    {showSpeedMenu && (
                                        <div className="absolute bottom-full right-0 mb-2 bg-[#1E1E1E] rounded-lg overflow-hidden shadow-xl border border-[#2A2A2A] z-50">
                                            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(speed => (
                                                <button
                                                    key={speed}
                                                    onClick={() => handleSpeedChange(speed)}
                                                    className={`block w-full px-3 sm:px-4 py-1.5 sm:py-2 text-left text-xs sm:text-sm hover:bg-[#2A2A2A] active:bg-[#2A2A2A] transition-colors ${
                                                        currentSpeed === speed ? 'text-[#0D47A1] bg-[#0D47A1]/10' : 'text-[#F5F5F5]'
                                                    }`}
                                                >
                                                    {speed}x
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <button
                                    className="p-1.5 sm:p-2 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors hidden md:block"
                                >
                                    <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </button>

                                <button
                                    onClick={toggleFullscreen}
                                    className="p-1.5 sm:p-2 hover:bg-white/10 active:bg-white/10 rounded-lg transition-colors"
                                >
                                    <Maximize className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LessonPlayer;
