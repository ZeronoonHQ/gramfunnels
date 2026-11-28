import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    Play,
    Pause,
    CheckCircle2,
    ChevronLeft,
    ChevronDown,
    ChevronUp,
    BookOpen,
    Clock,
    Award,
    Star,
    Bell,
    Volume2,
    VolumeX,
    Maximize,
    Settings,
    SkipForward,
    SkipBack,
    Mail,
    MessageSquare
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fetchCourseWithProgress, formatDuration } from '../utils/courseQueries';
import {
    markLessonComplete,
    markLessonIncomplete,
    updateVideoProgress,
    fetchLessonProgressForCourse
} from '../utils/progressQueries';
import type { CourseWithProgress, Lesson, UserLessonProgress } from '../types/course';
import { useToast } from '../hooks/useToast';
import LessonPlayer from '../components/LessonPlayer';
import CourseProgress from '../components/CourseProgress';
import ResourceDownload from '../components/ResourceDownload';

// Mock course data - WILL BE REPLACED
const courseData = {
    title: "TWITTER/X Outreach Masterclass",
    subtitle: "Starting Campaign",
    description: "Master the art of automated outreach on X/Twitter and scale your social media marketing to new heights",
    instructor: {
        name: "Fort Michael",
        title: "Marketing Automation Specialist",
        rating: 4.8,
        students: 15420
    },
    stats: {
        lessons: 28,
        duration: "3h 45min",
        rating: 4.5,
        reviews: 126
    },
    progress: 35,
    modules: [
        {
            id: 1,
            title: "Getting Started",
            duration: "25min",
            expanded: true,
            lessons: [
                { id: 1, title: "Welcome to X Outreach", duration: "3 min", completed: true, locked: false },
                { id: 2, title: "Connecting Your Account", duration: "5 min", completed: true, locked: false },
                { id: 3, title: "Platform Overview & Dashboard", duration: "8 min", completed: false, locked: false, current: true },
                { id: 4, title: "Setting Up Your Profile", duration: "9 min", completed: false, locked: false }
            ]
        },
        {
            id: 2,
            title: "Lead Generation",
            duration: "42min",
            expanded: false,
            lessons: [
                { id: 5, title: "Understanding Scraping Campaigns", duration: "10 min", completed: false, locked: false },
                { id: 6, title: "Finding Your Target Audience", duration: "12 min", completed: false, locked: false },
                { id: 7, title: "Building Lead Lists", duration: "10 min", completed: false, locked: false },
                { id: 8, title: "Quality vs Quantity", duration: "10 min", completed: false, locked: false }
            ]
        },
        {
            id: 3,
            title: "DM Campaigns",
            duration: "55min",
            expanded: false,
            lessons: [
                { id: 9, title: "Creating Your First Campaign", duration: "12 min", completed: false, locked: false },
                { id: 10, title: "Writing Effective DM Messages", duration: "15 min", completed: false, locked: false },
                { id: 11, title: "Message Personalization", duration: "13 min", completed: false, locked: false },
                { id: 12, title: "Timing & Scheduling", duration: "15 min", completed: false, locked: false }
            ]
        },
        {
            id: 4,
            title: "Advanced Strategies",
            duration: "48min",
            expanded: false,
            lessons: [
                { id: 13, title: "A/B Testing Messages", duration: "14 min", completed: false, locked: false },
                { id: 14, title: "Follow-up Sequences", duration: "12 min", completed: false, locked: false },
                { id: 15, title: "Avoiding Spam Filters", duration: "11 min", completed: false, locked: false },
                { id: 16, title: "Rate Limits & Best Practices", duration: "11 min", completed: false, locked: false }
            ]
        },
        {
            id: 5,
            title: "Analytics & Optimization",
            duration: "38min",
            expanded: false,
            lessons: [
                { id: 17, title: "Reading Your Dashboard", duration: "10 min", completed: false, locked: false },
                { id: 18, title: "Key Metrics to Track", duration: "9 min", completed: false, locked: false },
                { id: 19, title: "Improving Response Rates", duration: "10 min", completed: false, locked: false },
                { id: 20, title: "Campaign Optimization", duration: "9 min", completed: false, locked: false }
            ]
        },
        {
            id: 6,
            title: "Automation Workflows",
            duration: "45min",
            expanded: false,
            lessons: [
                { id: 21, title: "Introduction to Workflows", duration: "8 min", completed: false, locked: false },
                { id: 22, title: "Building Custom Workflows", duration: "15 min", completed: false, locked: false },
                { id: 23, title: "Workflow Triggers & Actions", duration: "12 min", completed: false, locked: false },
                { id: 24, title: "Advanced Workflow Logic", duration: "10 min", completed: false, locked: false }
            ]
        },
        {
            id: 7,
            title: "Scaling & Growth",
            duration: "32min",
            expanded: false,
            lessons: [
                { id: 25, title: "Managing Multiple Accounts", duration: "10 min", completed: false, locked: false },
                { id: 26, title: "Scaling Your Operations", duration: "12 min", completed: false, locked: false },
                { id: 27, title: "Team Collaboration", duration: "8 min", completed: false, locked: false },
                { id: 28, title: "Final Tips & Next Steps", duration: "2 min", completed: false, locked: false }
            ]
        }
    ]
};

const Course = () => {
    const navigate = useNavigate();
    const { courseId } = useParams<{ courseId?: string }>();
    const { success, error: showError } = useToast();

    // State
    const [activeTab, setActiveTab] = useState('overview');
    const [expandedModules, setExpandedModules] = useState<number[]>([1]);
    const [showCourseContent, setShowCourseContent] = useState(false);

    // Data state
    const [courseData, setCourseData] = useState<CourseWithProgress | null>(null);
    const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
    const [lessonProgress, setLessonProgress] = useState<Map<string, UserLessonProgress>>(new Map());
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);

    // Fetch user and course data
    useEffect(() => {
        async function loadCourseData() {
            try {
                setLoading(true);

                // Get current user
                const { data: { user }, error: authError } = await supabase.auth.getUser();
                if (authError || !user) {
                    navigate('/login');
                    return;
                }
                setUserId(user.id);

                // Use courseId from URL or default to first course
                let targetCourseId = courseId;

                // If no courseId in URL, fetch the first available course
                if (!targetCourseId) {
                    const { data: courses } = await supabase
                        .from('courses')
                        .select('id')
                        .eq('status', 'published')
                        .limit(1)
                        .single();

                    if (courses) {
                        targetCourseId = courses.id;
                    }
                }

                if (!targetCourseId) {
                    showError('No courses available');
                    setLoading(false);
                    return;
                }

                // Fetch course with progress
                const data = await fetchCourseWithProgress(targetCourseId, user.id);
                if (!data) {
                    showError('Course not found');
                    navigate('/dashboard');
                    return;
                }

                setCourseData(data);

                // Fetch lesson progress
                const progress = await fetchLessonProgressForCourse(user.id, targetCourseId);
                const progressMap = new Map(progress.map(p => [p.lesson_id, p]));
                setLessonProgress(progressMap);

                // Set current lesson (last accessed or first lesson)
                if (data.userProgress?.current_lesson_id) {
                    const currentLessonData = data.modules
                        .flatMap(m => m.lessons)
                        .find(l => l.id === data.userProgress?.current_lesson_id);
                    setCurrentLesson(currentLessonData || data.modules[0]?.lessons[0] || null);
                } else {
                    setCurrentLesson(data.modules[0]?.lessons[0] || null);
                }

                // Expand first module by default
                if (data.modules.length > 0) {
                    setExpandedModules([data.modules[0].module_number]);
                }

            } catch (err) {
                console.error('Error loading course data:', err);
                showError('Failed to load course');
            } finally {
                setLoading(false);
            }
        }

        loadCourseData();
    }, [courseId, navigate, showError]);

    const toggleModule = (moduleId: number) => {
        setExpandedModules(prev =>
            prev.includes(moduleId)
                ? prev.filter(id => id !== moduleId)
                : [...prev, moduleId]
        );
    };

    // Handle marking lesson as complete/incomplete
    const handleToggleLessonComplete = async (lesson: Lesson) => {
        if (!userId || !courseData) return;

        try {
            const isCompleted = lessonProgress.get(lesson.id)?.is_completed || false;

            if (isCompleted) {
                await markLessonIncomplete(userId, lesson.id, courseData.course.id);
                success('Lesson marked as incomplete');
            } else {
                await markLessonComplete(userId, lesson.id, courseData.course.id);
                success('Lesson completed!');
            }

            // Refresh progress
            const progress = await fetchLessonProgressForCourse(userId, courseData.course.id);
            const progressMap = new Map(progress.map(p => [p.lesson_id, p]));
            setLessonProgress(progressMap);

            // Refresh course progress
            const updatedCourse = await fetchCourseWithProgress(courseData.course.id, userId);
            if (updatedCourse) {
                setCourseData(updatedCourse);
            }
        } catch (err) {
            console.error('Error toggling lesson completion:', err);
            showError('Failed to update lesson progress');
        }
    };

    // Handle video progress updates from LessonPlayer
    const handleVideoProgressUpdate = async (currentTime: number, duration: number) => {
        if (!currentLesson || !userId || !courseData) return;

        try {
            await updateVideoProgress(userId, currentLesson.id, courseData.course.id, currentTime, duration);

            // Refresh progress map
            const progress = await fetchLessonProgressForCourse(userId, courseData.course.id);
            const progressMap = new Map(progress.map(p => [p.lesson_id, p]));
            setLessonProgress(progressMap);
        } catch (err) {
            console.error('Error updating video progress:', err);
        }
    };

    // Handle lesson completion from video player
    const handleLessonComplete = async () => {
        if (!currentLesson || !userId || !courseData) return;

        try {
            await markLessonComplete(userId, currentLesson.id, courseData.course.id);
            success('Lesson completed!');

            // Refresh progress
            const progress = await fetchLessonProgressForCourse(userId, courseData.course.id);
            const progressMap = new Map(progress.map(p => [p.lesson_id, p]));
            setLessonProgress(progressMap);

            // Refresh course progress
            const updatedCourse = await fetchCourseWithProgress(courseData.course.id, userId);
            if (updatedCourse) {
                setCourseData(updatedCourse);
            }
        } catch (err) {
            console.error('Error completing lesson:', err);
        }
    };

    // Handle switching lessons
    const handleLessonClick = (lesson: Lesson) => {
        setCurrentLesson(lesson);
        setShowCourseContent(false);
        setIsPlaying(false);
    };

    const getTotalLessons = () => {
        if (!courseData) return 0;
        return courseData.modules.reduce((sum, module) => sum + module.lessons.length, 0);
    };

    const getCompletedLessons = () => {
        if (!courseData) return 0;
        return courseData.modules.reduce((sum, module) =>
            sum + module.lessons.filter(l => lessonProgress.get(l.id)?.is_completed).length, 0
        );
    };

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'author', label: 'Author' },
        { id: 'faq', label: 'FAQ' },
        { id: 'announcements', label: 'Announcements' },
        { id: 'reviews', label: 'Reviews' }
    ];

    // Loading screen
    if (loading) {
        return (
            <div className="min-h-screen bg-[#121212] flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0D47A1] mx-auto mb-4"></div>
                    <p className="text-[#B0B0B0]">Loading course...</p>
                </div>
            </div>
        );
    }

    // If no course data after loading, show error
    if (!courseData && !loading) {
        return (
            <div className="min-h-screen bg-[#121212] flex items-center justify-center p-4">
                <div className="text-center">
                    <h2 className="text-xl font-semibold text-[#F5F5F5] mb-2">No course available</h2>
                    <p className="text-[#B0B0B0] mb-4">This course doesn't exist or you don't have access to it.</p>
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="px-6 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-medium transition-colors"
                    >
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#121212] pb-20 md:pb-0">
            {/* Top Header - Minimal */}
            <div className="bg-[#1A1A1A] border-b border-[#2A2A2A] sticky top-0 z-40">
                <div className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-6 py-3 md:py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="p-1.5 sm:p-2 hover:bg-[#2A2A2A] active:bg-[#2A2A2A] rounded-lg transition-colors flex-shrink-0"
                            >
                                <ChevronLeft className="w-5 h-5 text-[#B0B0B0]" />
                            </button>
                            {/* Desktop Breadcrumb */}
                            <div className="hidden md:flex items-center space-x-2 text-sm text-[#808080]">
                                <span className="hover:text-[#F5F5F5] cursor-pointer">Courses</span>
                                <span>/</span>
                                <span className="hover:text-[#F5F5F5] cursor-pointer">{courseData?.course.subtitle || 'Course'}</span>
                                <span>/</span>
                                <span className="text-[#F5F5F5] font-medium truncate">{courseData?.course.title}</span>
                            </div>
                            {/* Mobile Title */}
                            <div className="md:hidden flex-1 min-w-0">
                                <h1 className="text-sm font-medium text-[#F5F5F5] truncate">{courseData?.course.title}</h1>
                            </div>
                        </div>
                        {/*<div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">*/}
                        {/*    <button className="p-1.5 sm:p-2 hover:bg-[#2A2A2A] active:bg-[#2A2A2A] rounded-lg transition-colors">*/}
                        {/*        <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-[#B0B0B0]" />*/}
                        {/*    </button>*/}
                        {/*    <button className="p-1.5 sm:p-2 hover:bg-[#2A2A2A] active:bg-[#2A2A2A] rounded-lg transition-colors relative">*/}
                        {/*        <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-[#B0B0B0]" />*/}
                        {/*        <span className="absolute top-1 right-1 w-1.5 h-1.5 sm:w-2 sm:h-2 bg-[#D32F2F] rounded-full"></span>*/}
                        {/*    </button>*/}
                        {/*</div>*/}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-6 py-4 md:py-8">
                <div className="flex flex-col lg:flex-row gap-4 md:gap-8">
                    {/* Left Column - Video & Content */}
                    <div className="flex-1 space-y-4 md:space-y-6">
                        {/* Course Header - Desktop Only */}
                        <div className="hidden md:block">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <div className="flex items-center space-x-3 mb-2">
                                        <h1 className="text-2xl lg:text-3xl font-semibold text-[#F5F5F5]">{courseData.course.title}</h1>
                                    </div>
                                    <div className="flex items-center space-x-2 text-sm">
                                        <span className="inline-flex items-center px-2.5 py-1 bg-[#0D47A1]/20 text-[#1976D2] rounded-md font-medium border border-[#0D47A1]/30">
                                            {courseData.course.subtitle}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center space-x-4 lg:space-x-6 text-sm text-[#808080]">
                                <div className="flex items-center space-x-1.5">
                                    <Play className="w-4 h-4" />
                                    <span>{courseData.course.total_lessons} lessons</span>
                                </div>
                                <div className="flex items-center space-x-1.5">
                                    <Clock className="w-4 h-4" />
                                    <span>{courseData.course.estimated_duration_minutes ? `${Math.floor(courseData.course.estimated_duration_minutes / 60)}h ${courseData.course.estimated_duration_minutes % 60}min` : 'N/A'}</span>
                                </div>
                                {/*<div className="flex items-center space-x-1.5">*/}
                                {/*    <Star className="w-4 h-4 fill-[#FFB300] text-[#FFB300]" />*/}
                                {/*    <span className="font-medium text-[#F5F5F5]">{courseData.course.average_rating.toFixed(1)}</span>*/}
                                {/*    <span>({courseData.course.total_reviews} reviews)</span>*/}
                                {/*</div>*/}
                            </div>
                        </div>

                        {/* Mobile Course Stats */}
                        <div className="md:hidden bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] p-4">
                            <div className="flex items-center mb-3">
                                <div className="flex items-center space-x-2 text-xs">
                                    <span className="inline-flex items-center px-2 py-0.5 bg-[#0D47A1]/20 text-[#1976D2] rounded-md font-medium border border-[#0D47A1]/30">
                                        {courseData.course.subtitle}
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3 text-xs text-[#808080]">
                                <div className="flex flex-col items-center text-center">
                                    <Play className="w-4 h-4 mb-1" />
                                    <span>{courseData.course.total_lessons} lessons</span>
                                </div>
                                <div className="flex flex-col items-center text-center">
                                    <Clock className="w-4 h-4 mb-1" />
                                    <span>{courseData.course.estimated_duration_minutes ? `${Math.floor(courseData.course.estimated_duration_minutes / 60)}h ${courseData.course.estimated_duration_minutes % 60}min` : 'N/A'}</span>
                                </div>
                                <div className="flex flex-col items-center text-center">
                                    <Star className="w-4 h-4 mb-1 fill-[#FFB300] text-[#FFB300]" />
                                    <div className="flex items-center space-x-1">
                                        <span className="font-medium text-[#F5F5F5]">{courseData.course.average_rating.toFixed(1)}</span>
                                        <span className="text-[10px]">({courseData.course.total_reviews})</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Video Player */}
                        {currentLesson && (
                            <LessonPlayer
                                lesson={currentLesson}
                                onProgressUpdate={handleVideoProgressUpdate}
                                onComplete={handleLessonComplete}
                                initialPosition={lessonProgress.get(currentLesson.id)?.last_position_seconds || 0}
                            />
                        )}

                        {/* Tabs */}
                        <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A]">
                            <div className="border-b border-[#2A2A2A] px-3 sm:px-4 md:px-6 overflow-x-auto scrollbar-hide">
                                <div className="flex space-x-4 sm:space-x-6 md:space-x-8 min-w-max sm:min-w-0">
                                    {tabs.map(tab => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`py-3 md:py-4 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                                                activeTab === tab.id
                                                    ? 'border-[#0D47A1] text-[#0D47A1]'
                                                    : 'border-transparent text-[#808080] hover:text-[#F5F5F5] active:text-[#F5F5F5]'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Tab Content */}
                            <div className="p-4 sm:p-5 md:p-6">
                                {activeTab === 'overview' && (
                                    <div className="space-y-4 md:space-y-6">
                                        <div>
                                            <h2 className="text-lg md:text-xl font-semibold text-[#F5F5F5] mb-2 md:mb-3">About Course</h2>
                                            <p className="text-sm md:text-base text-[#B0B0B0] leading-relaxed mb-3 md:mb-4">
                                                {courseData.course.description || 'No description available'}
                                            </p>
                                            {courseData.userProgress && (
                                                <div className="mt-4 p-4 bg-[#121212] rounded-lg border border-[#2A2A2A]">
                                                    <CourseProgress
                                                        lessonsCompleted={courseData.userProgress.lessons_completed}
                                                        totalLessons={courseData.userProgress.total_lessons}
                                                        progressPercentage={courseData.userProgress.progress_percentage}
                                                        variant="linear"
                                                        size="medium"
                                                        showStats={true}
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <div>
                                            <h3 className="text-base md:text-lg font-semibold text-[#F5F5F5] mb-3 md:mb-4">What You'll Learn</h3>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                                                {[
                                                    'Connect and manage X/Twitter accounts',
                                                    'Build targeted lead lists with scraping',
                                                    'Create high-converting DM campaigns',
                                                    'Write personalized outreach messages',
                                                    'Analyze campaign performance metrics',
                                                    'Build automated workflow sequences',
                                                    'Scale your outreach operations',
                                                    'Avoid spam filters and rate limits'
                                                ].map((item, index) => (
                                                    <div key={index} className="flex items-start space-x-2">
                                                        <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-[#00C853] flex-shrink-0 mt-0.5" />
                                                        <span className="text-sm md:text-base text-[#B0B0B0]">{item}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'author' && (
                                    <div>
                                        <h2 className="text-lg md:text-xl font-semibold text-[#F5F5F5] mb-3 md:mb-4">Instructor</h2>
                                        <div className="flex items-start space-x-3 md:space-x-4">
                                            {courseData.course.instructor_avatar_url ? (
                                                <img
                                                    src={courseData.course.instructor_avatar_url}
                                                    alt={courseData.course.instructor_name}
                                                    className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full object-cover flex-shrink-0"
                                                />
                                            ) : (
                                                <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-gradient-to-br from-[#0D47A1] to-[#1976D2] flex items-center justify-center text-white text-base sm:text-lg md:text-xl font-semibold flex-shrink-0">
                                                    {courseData.course.instructor_name.split(' ').map(n => n[0]).join('')}
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center space-x-2 mb-1">
                                                    <h3 className="text-base md:text-lg font-semibold text-[#F5F5F5]">{courseData.course.instructor_name}</h3>
                                                    <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-[#0D47A1]" />
                                                </div>
                                                {courseData.course.instructor_title && (
                                                    <p className="text-[#808080] text-xs md:text-sm mb-2">{courseData.course.instructor_title}</p>
                                                )}
                                                <div className="flex items-center space-x-3 md:space-x-4 text-xs md:text-sm">
                                                    <div className="flex items-center space-x-1">
                                                        <Star className="w-3.5 h-3.5 md:w-4 md:h-4 fill-[#FFB300] text-[#FFB300]" />
                                                        <span className="font-medium text-[#F5F5F5]">{courseData.course.instructor_rating.toFixed(1)}</span>
                                                    </div>
                                                    <span className="text-[#808080]">{courseData.course.total_students.toLocaleString()} students</span>
                                                </div>
                                                {courseData.course.instructor_bio && (
                                                    <p className="text-sm md:text-base text-[#B0B0B0] mt-3 leading-relaxed">
                                                        {courseData.course.instructor_bio}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Lesson Resources */}
                        {currentLesson && (
                            <ResourceDownload
                                lessonId={currentLesson.id}
                                className="mt-6"
                            />
                        )}

                    </div>

                    {/* Right Sidebar - Course Content - Desktop */}
                    <div className="hidden lg:block w-96 flex-shrink-0">
                        <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] sticky top-8">
                            <div className="p-6 border-b border-[#2A2A2A]">
                                <h2 className="text-lg font-semibold text-[#F5F5F5] mb-4">Course content</h2>
                            </div>

                            <div className="max-h-[calc(100vh-200px)] overflow-y-auto">
                                {courseData.modules.map((module) => (
                                    <div key={module.module_number} className="border-b border-[#2A2A2A] last:border-b-0">
                                        <button
                                            onClick={() => toggleModule(module.module_number)}
                                            className="w-full px-6 py-4 flex items-center justify-between hover:bg-[#1A1A1A] transition-colors text-left"
                                        >
                                            <div className="flex-1">
                                                <div className="font-medium text-[#F5F5F5] mb-1">
                                                    {String(module.module_number).padStart(2, '0')}: {module.module_title}
                                                </div>
                                                <div className="text-sm text-[#808080]">{module.module_duration}</div>
                                            </div>
                                            {expandedModules.includes(module.module_number) ? (
                                                <ChevronUp className="w-5 h-5 text-[#808080]" />
                                            ) : (
                                                <ChevronDown className="w-5 h-5 text-[#808080]" />
                                            )}
                                        </button>

                                        {expandedModules.includes(module.module_number) && (
                                            <div className="bg-[#121212]">
                                                {module.lessons.map((lesson) => {
                                                    const progress = lessonProgress.get(lesson.id);
                                                    const isCurrentLesson = currentLesson?.id === lesson.id;
                                                    return (
                                                        <button
                                                            key={lesson.id}
                                                            disabled={lesson.is_locked}
                                                            onClick={() => handleLessonClick(lesson)}
                                                            className={`w-full px-6 py-3 flex items-center space-x-3 text-left transition-colors ${
                                                                lesson.is_locked
                                                                    ? 'opacity-50 cursor-not-allowed'
                                                                    : 'hover:bg-[#1A1A1A]'
                                                            }`}
                                                        >
                                                            <div className="flex-shrink-0">
                                                                {progress?.is_completed ? (
                                                                    <CheckCircle2 className="w-5 h-5 text-[#00C853]" />
                                                                ) : lesson.is_locked ? (
                                                                    <Lock className="w-5 h-5 text-[#808080]" />
                                                                ) : isCurrentLesson ? (
                                                                    <div className="w-5 h-5 rounded-full bg-[#0D47A1] flex items-center justify-center">
                                                                        <Play className="w-3 h-3 text-white ml-0.5" />
                                                                    </div>
                                                                ) : (
                                                                    <Play className="w-5 h-5 text-[#808080]" />
                                                                )}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className={`text-sm font-medium truncate ${
                                                                    isCurrentLesson ? 'text-[#0D47A1]' : 'text-[#B0B0B0]'
                                                                }`}>
                                                                    {lesson.title}
                                                                </div>
                                                            </div>
                                                            <div className="text-sm text-[#808080]">
                                                                {lesson.video_duration_seconds ? formatDuration(lesson.video_duration_seconds) : '-'}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Bottom Sheet - Course Content */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50">
                {/* Collapsed State - Trigger Button */}
                {!showCourseContent && currentLesson && (
                    <div className="bg-[#1A1A1A] border-t border-[#2A2A2A] px-4 py-3 flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                            <div className="text-xs text-[#808080] mb-0.5">Currently playing</div>
                            <div className="text-sm font-medium text-[#F5F5F5] truncate">{currentLesson.title}</div>
                        </div>
                        <button
                            onClick={() => setShowCourseContent(true)}
                            className="ml-3 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] active:bg-[#0D47A1] text-white rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 flex-shrink-0"
                        >
                            <BookOpen className="w-4 h-4" />
                            <span>Lessons</span>
                        </button>
                    </div>
                )}

                {/* Expanded State - Full Course Content */}
                {showCourseContent && (
                    <>
                        {/* Backdrop */}
                        <div
                            className="fixed inset-0 bg-black/60 -z-10"
                            onClick={() => setShowCourseContent(false)}
                        />

                        {/* Bottom Sheet */}
                        <div className="bg-[#1E1E1E] rounded-t-2xl border-t border-x border-[#2A2A2A] max-h-[85vh] flex flex-col animate-slide-up">
                            {/* Header */}
                            <div className="px-4 py-4 border-b border-[#2A2A2A] flex items-center justify-between flex-shrink-0">
                                <div>
                                    <h2 className="text-base font-semibold text-[#F5F5F5]">Course content</h2>
                                    <div className="text-xs text-[#808080] mt-0.5">
                                        {getCompletedLessons()}/{getTotalLessons()} lessons completed
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowCourseContent(false)}
                                    className="p-2 hover:bg-[#2A2A2A] active:bg-[#2A2A2A] rounded-lg transition-colors"
                                >
                                    <ChevronDown className="w-5 h-5 text-[#B0B0B0]" />
                                </button>
                            </div>

                            {/* Scrollable Content */}
                            <div className="overflow-y-auto flex-1">
                                {courseData.modules.map((module) => (
                                    <div key={module.module_number} className="border-b border-[#2A2A2A] last:border-b-0">
                                        <button
                                            onClick={() => toggleModule(module.module_number)}
                                            className="w-full px-4 py-3 flex items-center justify-between active:bg-[#1A1A1A] transition-colors text-left"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="font-medium text-[#F5F5F5] mb-0.5 text-sm">
                                                    {String(module.module_number).padStart(2, '0')}: {module.module_title}
                                                </div>
                                                <div className="text-xs text-[#808080]">{module.module_duration}</div>
                                            </div>
                                            {expandedModules.includes(module.module_number) ? (
                                                <ChevronUp className="w-5 h-5 text-[#808080] flex-shrink-0 ml-2" />
                                            ) : (
                                                <ChevronDown className="w-5 h-5 text-[#808080] flex-shrink-0 ml-2" />
                                            )}
                                        </button>

                                        {expandedModules.includes(module.module_number) && (
                                            <div className="bg-[#121212]">
                                                {module.lessons.map((lesson) => {
                                                    const progress = lessonProgress.get(lesson.id);
                                                    const isCurrentLesson = currentLesson?.id === lesson.id;
                                                    return (
                                                        <button
                                                            key={lesson.id}
                                                            disabled={lesson.is_locked}
                                                            className={`w-full px-4 py-2.5 flex items-center space-x-2.5 text-left transition-colors ${
                                                                lesson.is_locked
                                                                    ? 'opacity-50 cursor-not-allowed'
                                                                    : 'active:bg-[#1A1A1A]'
                                                            }`}
                                                            onClick={() => {
                                                                if (!lesson.is_locked) {
                                                                    handleLessonClick(lesson);
                                                                }
                                                            }}
                                                        >
                                                            <div className="flex-shrink-0">
                                                                {progress?.is_completed ? (
                                                                    <CheckCircle2 className="w-4 h-4 text-[#00C853]" />
                                                                ) : lesson.is_locked ? (
                                                                    <Lock className="w-4 h-4 text-[#808080]" />
                                                                ) : isCurrentLesson ? (
                                                                    <div className="w-4 h-4 rounded-full bg-[#0D47A1] flex items-center justify-center">
                                                                        <Play className="w-2.5 h-2.5 text-white ml-0.5" />
                                                                    </div>
                                                                ) : (
                                                                    <Play className="w-4 h-4 text-[#808080]" />
                                                                )}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className={`text-xs font-medium truncate ${
                                                                    isCurrentLesson ? 'text-[#0D47A1]' : 'text-[#B0B0B0]'
                                                                }`}>
                                                                    {lesson.title}
                                                                </div>
                                                            </div>
                                                            <div className="text-xs text-[#808080] flex-shrink-0">
                                                                {lesson.video_duration_seconds ? formatDuration(lesson.video_duration_seconds) : '-'}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default Course;
