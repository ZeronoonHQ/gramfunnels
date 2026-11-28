import React, { useState, useEffect } from 'react';
import {
    Download,
    FileText,
    File,
    FileCode,
    Paperclip,
    Loader2
} from 'lucide-react';
import type { LessonResource } from '../types/course';
import { fetchLessonResources, trackResourceDownload } from '../utils/resourceQueries';

interface ResourceDownloadProps {
    lessonId: string;
    className?: string;
}

const ResourceDownload: React.FC<ResourceDownloadProps> = ({
    lessonId,
    className = ''
}) => {
    const [resources, setResources] = useState<LessonResource[]>([]);
    const [loading, setLoading] = useState(true);
    const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        loadResources();
    }, [lessonId]);

    const loadResources = async () => {
        try {
            setLoading(true);
            const data = await fetchLessonResources(lessonId);
            setResources(data);
        } catch (error) {
            console.error('Error loading resources:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (resource: LessonResource) => {
        try {
            setDownloadingIds(prev => new Set(prev).add(resource.id));

            // Track download
            await trackResourceDownload(resource.id);

            // Trigger download
            const link = document.createElement('a');
            link.href = resource.file_url;
            link.download = resource.title;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // Update download count locally
            setResources(prev =>
                prev.map(r =>
                    r.id === resource.id
                        ? { ...r, download_count: r.download_count + 1 }
                        : r
                )
            );
        } catch (error) {
            console.error('Error downloading resource:', error);
        } finally {
            setDownloadingIds(prev => {
                const newSet = new Set(prev);
                newSet.delete(resource.id);
                return newSet;
            });
        }
    };

    const getResourceIcon = (type: string) => {
        switch (type) {
            case 'pdf':
            case 'document':
                return <FileText className="w-5 h-5 text-[#D32F2F]" />;
            case 'code':
                return <FileCode className="w-5 h-5 text-[#00C853]" />;
            case 'template':
            case 'worksheet':
                return <File className="w-5 h-5 text-[#0D47A1]" />;
            default:
                return <Paperclip className="w-5 h-5 text-[#808080]" />;
        }
    };

    const formatFileSize = (bytes: number | null): string => {
        if (!bytes) return 'Unknown size';
        const kb = bytes / 1024;
        const mb = kb / 1024;

        if (mb >= 1) {
            return `${mb.toFixed(2)} MB`;
        }
        return `${kb.toFixed(2)} KB`;
    };

    const getResourceTypeLabel = (type: string): string => {
        const labels: Record<string, string> = {
            pdf: 'PDF',
            document: 'Document',
            template: 'Template',
            worksheet: 'Worksheet',
            code: 'Code',
            other: 'File'
        };
        return labels[type] || 'File';
    };

    if (loading) {
        return (
            <div className={`flex items-center justify-center p-8 ${className}`}>
                <Loader2 className="w-6 h-6 text-[#0D47A1] animate-spin" />
            </div>
        );
    }

    if (resources.length === 0) {
        return null; // Don't show anything if no resources
    }

    return (
        <div className={className}>
            <h3 className="text-base md:text-lg font-semibold text-[#F5F5F5] mb-3 md:mb-4">
                Downloadable Resources
            </h3>

            <div className="space-y-2">
                {resources.map(resource => (
                    <div
                        key={resource.id}
                        className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3 md:p-4 hover:border-[#0D47A1]/30 transition-colors"
                    >
                        <div className="flex items-start space-x-3">
                            {/* File Icon */}
                            <div className="flex-shrink-0 mt-0.5">
                                {getResourceIcon(resource.resource_type)}
                            </div>

                            {/* Resource Info */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between space-x-3">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm md:text-base font-medium text-[#F5F5F5] truncate">
                                            {resource.title}
                                        </h4>
                                        {resource.description && (
                                            <p className="text-xs md:text-sm text-[#808080] mt-1 line-clamp-2">
                                                {resource.description}
                                            </p>
                                        )}
                                    </div>

                                    {/* Download Button */}
                                    <button
                                        onClick={() => handleDownload(resource)}
                                        disabled={downloadingIds.has(resource.id)}
                                        className="flex-shrink-0 p-2 hover:bg-[#0D47A1]/10 active:bg-[#0D47A1]/20 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        title="Download resource"
                                    >
                                        {downloadingIds.has(resource.id) ? (
                                            <Loader2 className="w-4 h-4 md:w-5 md:h-5 text-[#0D47A1] animate-spin" />
                                        ) : (
                                            <Download className="w-4 h-4 md:w-5 md:h-5 text-[#0D47A1]" />
                                        )}
                                    </button>
                                </div>

                                {/* Resource Metadata */}
                                <div className="flex items-center space-x-3 mt-2 text-xs text-[#808080]">
                                    <span className="px-2 py-0.5 bg-[#2A2A2A] rounded-md">
                                        {getResourceTypeLabel(resource.resource_type)}
                                    </span>
                                    {resource.file_size_bytes && (
                                        <span>{formatFileSize(resource.file_size_bytes)}</span>
                                    )}
                                    <span>{resource.download_count} downloads</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ResourceDownload;
