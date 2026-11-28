import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Play,
    Clock,
    Star,
    Lock,
    BookOpen,
    TrendingUp,
    Search,
    Filter,
    Loader2
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fetchUserCourses, fetchPublishedCourses } from '../utils/courseQueries';
import { fetchAllCourseProgress } from '../utils/progressQueries';
import type { Course, UserCourseProgress } from '../types/course';
import CourseProgress from './CourseProgress';

interface CourseCatalogProps {
    viewMode?: 'all' | 'enrolled';
    gridCols?: 2 | 3 | 4;
    showFilters?: boolean;
    className?: string;
}

const CourseCatalog: React.FC<CourseCatalogProps> = ({
    viewMode = 'enrolled',
    gridCols = 3,
    showFilters = false,
    className = ''
}) => {
    const navigate = useNavigate();
    const [courses, setCourses] = useState<Course[]>([]);
    const [progressMap, setProgressMap] = useState<Map<string, UserCourseProgress>>(new Map());
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        loadCourses();
    }, [viewMode]);

    const loadCourses = async () => {
        try {
            setLoading(true);

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            setUserId(user.id);

            // Fetch courses based on view mode
            let coursesData: Course[];
            if (viewMode === 'enrolled') {
                coursesData = await fetchUserCourses(user.id);
            } else {
                coursesData = await fetchPublishedCourses();
            }

            setCourses(coursesData);

            // Fetch user progress for all courses
            const progressData = await fetchAllCourseProgress(user.id);
            const progressMapData = new Map(
                progressData.map(p => [p.course_id, p])
            );
            setProgressMap(progressMapData);

        } catch (error) {
            console.error('Error loading courses:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCourseClick = (courseId: string) => {
        navigate(`/course/${courseId}`);
    };

    const formatDuration = (minutes: number | null): string => {
        if (!minutes) return 'Duration varies';
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        if (hours > 0) {
            return `${hours}h ${mins}m`;
        }
        return `${mins}m`;
    };

    const filteredCourses = courses.filter(course => {
        const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            course.description?.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesCategory = selectedCategory === 'all' || course.category_id === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    const gridColsClass = {
        2: 'grid-cols-1 md:grid-cols-2',
        3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
        4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
    };

    if (loading) {
        return (
            <div className={`flex items-center justify-center p-12 ${className}`}>
                <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
            </div>
        );
    }

    if (courses.length === 0) {
        return (
            <div className={`text-center p-12 ${className}`}>
                <BookOpen className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">
                    {viewMode === 'enrolled' ? 'No courses enrolled' : 'No courses available'}
                </h3>
                <p className="text-[#808080]">
                    {viewMode === 'enrolled'
                        ? 'Start learning by enrolling in a course'
                        : 'Check back later for new courses'}
                </p>
            </div>
        );
    }

    return (
        <div className={className}>
            {/* Search and Filters */}
            {showFilters && (
                <div className="mb-6 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        {/* Search */}
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#808080]" />
                            <input
                                type="text"
                                placeholder="Search courses..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:ring-2 focus:ring-[#0D47A1]/50"
                            />
                        </div>

                        {/* Category Filter */}
                        <button className="flex items-center space-x-2 px-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] hover:border-[#0D47A1]/50 transition-colors">
                            <Filter className="w-5 h-5" />
                            <span>Filter</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Course Grid */}
            <div className={`grid ${gridColsClass[gridCols]} gap-4 md:gap-6`}>
                {filteredCourses.map(course => {
                    const progress = progressMap.get(course.id);
                    const hasAccess = viewMode === 'enrolled'; // If enrolled, has access

                    return (
                        <div
                            key={course.id}
                            onClick={() => hasAccess && handleCourseClick(course.id)}
                            className={`bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] overflow-hidden transition-all ${
                                hasAccess
                                    ? 'cursor-pointer hover:border-[#0D47A1]/50 hover:shadow-lg hover:shadow-[#0D47A1]/10'
                                    : 'opacity-75 cursor-not-allowed'
                            }`}
                        >
                            {/* Course Thumbnail */}
                            <div className="relative aspect-video bg-gradient-to-br from-[#0D47A1] to-[#1976D2] flex items-center justify-center">
                                {course.thumbnail_url ? (
                                    <img
                                        src={course.thumbnail_url}
                                        alt={course.title}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <BookOpen className="w-16 h-16 text-white/50" />
                                )}

                                {!hasAccess && (
                                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                        <Lock className="w-12 h-12 text-white" />
                                    </div>
                                )}

                                {course.is_featured && (
                                    <div className="absolute top-2 right-2 px-2.5 py-1 bg-[#FFB300] text-black text-xs font-medium rounded-md">
                                        Featured
                                    </div>
                                )}
                            </div>

                            {/* Course Info */}
                            <div className="p-4">
                                <h3 className="text-base md:text-lg font-semibold text-[#F5F5F5] mb-2 line-clamp-2">
                                    {course.title}
                                </h3>

                                {course.description && (
                                    <p className="text-sm text-[#808080] mb-3 line-clamp-2">
                                        {course.description}
                                    </p>
                                )}

                                {/* Course Stats */}
                                <div className="flex items-center space-x-4 mb-3 text-xs text-[#808080]">
                                    <div className="flex items-center space-x-1">
                                        <Play className="w-3.5 h-3.5" />
                                        <span>{course.total_lessons} lessons</span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                        <Clock className="w-3.5 h-3.5" />
                                        <span>{formatDuration(course.estimated_duration_minutes)}</span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                        <Star className="w-3.5 h-3.5 fill-[#FFB300] text-[#FFB300]" />
                                        <span>{course.average_rating.toFixed(1)}</span>
                                    </div>
                                </div>

                                {/* Progress Bar */}
                                {progress && (
                                    <CourseProgress
                                        lessonsCompleted={progress.lessons_completed}
                                        totalLessons={progress.total_lessons}
                                        progressPercentage={progress.progress_percentage}
                                        variant="compact"
                                        showStats={false}
                                    />
                                )}

                                {/* Instructor */}
                                <div className="mt-3 pt-3 border-t border-[#2A2A2A] flex items-center space-x-2">
                                    {course.instructor_avatar_url ? (
                                        <img
                                            src={course.instructor_avatar_url}
                                            alt={course.instructor_name}
                                            className="w-6 h-6 rounded-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#0D47A1] to-[#1976D2] flex items-center justify-center text-white text-xs font-semibold">
                                            {course.instructor_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                        </div>
                                    )}
                                    <span className="text-xs text-[#808080]">{course.instructor_name}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* No Results */}
            {filteredCourses.length === 0 && searchQuery && (
                <div className="text-center py-12">
                    <Search className="w-12 h-12 text-[#808080] mx-auto mb-3" />
                    <p className="text-[#808080]">No courses found matching "{searchQuery}"</p>
                </div>
            )}
        </div>
    );
};

export default CourseCatalog;
