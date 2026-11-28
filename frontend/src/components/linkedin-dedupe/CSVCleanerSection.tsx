import React, { useState, useRef, useCallback } from 'react';
import Papa from 'papaparse';
import { bulkCheckHandles, normalizeLinkedInHandle } from '../../utils/linkedinDedupeApi';
import { Upload, FileText, Download, X, Loader2, AlertTriangle, ChevronDown } from 'lucide-react';

interface CSVStats {
    inputCount: number;
    cleanCount: number;
    alreadyContactedCount: number;
    duplicateCount: number;
}

interface ProcessedData {
    clean: string[];
    removed: Array<{ handle: string; reason: 'already_contacted' | 'duplicate' }>;
}

interface ParsedCSV {
    headers: string[];
    rows: Record<string, string>[];
    fileName: string;
}

const CSVCleanerSection: React.FC = () => {
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const [fileName, setFileName] = useState<string | null>(null);
    const [stats, setStats] = useState<CSVStats | null>(null);
    const [processedData, setProcessedData] = useState<ProcessedData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [parsedCSV, setParsedCSV] = useState<ParsedCSV | null>(null);
    const [selectedColumn, setSelectedColumn] = useState<string | null>(null);
    const [showColumnDropdown, setShowColumnDropdown] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Check if a value looks like it could contain a LinkedIn handle
    const looksLikeLinkedIn = (value: string): boolean => {
        if (!value || typeof value !== 'string') return false;
        const trimmed = value.trim().toLowerCase();

        // Check for LinkedIn URL patterns
        if (trimmed.includes('linkedin.com/in/')) return true;
        if (trimmed.includes('linkedin.com/pub/')) return true;

        // Check for handle-like patterns (alphanumeric with hyphens, reasonable length)
        if (/^[a-z0-9][a-z0-9-]{2,100}$/.test(trimmed)) return true;

        return false;
    };

    // Auto-detect which column likely contains LinkedIn handles
    const detectLinkedInColumn = (headers: string[], rows: Record<string, string>[]): string | null => {
        // First, check header names for obvious LinkedIn columns
        const linkedInHeaders = ['linkedin', 'linkedin_url', 'linkedin url', 'profile', 'profile_url', 'url', 'handle', 'linkedin_handle'];
        for (const header of headers) {
            if (linkedInHeaders.some(lh => header.toLowerCase().includes(lh))) {
                return header;
            }
        }

        // Sample first 10 rows to detect which column has LinkedIn-like data
        const sampleRows = rows.slice(0, 10);
        let bestColumn: string | null = null;
        let bestScore = 0;

        for (const header of headers) {
            let score = 0;
            for (const row of sampleRows) {
                if (looksLikeLinkedIn(row[header])) {
                    score++;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestColumn = header;
            }
        }

        // Only return if we found matches in at least 30% of sampled rows
        if (bestScore >= Math.max(1, sampleRows.length * 0.3)) {
            return bestColumn;
        }

        return null;
    };

    const parseCSVFile = async (file: File) => {
        setIsParsing(true);
        setError(null);
        setStats(null);
        setProcessedData(null);
        setParsedCSV(null);
        setSelectedColumn(null);
        setFileName(file.name);

        try {
            // Try parsing with different configurations
            const result = await new Promise<Papa.ParseResult<Record<string, string>>>((resolve, reject) => {
                Papa.parse(file, {
                    header: true,
                    skipEmptyLines: true,
                    transformHeader: (header) => header.trim(),
                    complete: resolve,
                    error: reject,
                });
            });

            // Check if we got any data
            if (!result.data || result.data.length === 0) {
                throw new Error('CSV file appears to be empty or could not be parsed.');
            }

            const headers = result.meta.fields || [];
            if (headers.length === 0) {
                throw new Error('No columns detected in CSV. Make sure your file has headers.');
            }

            const parsed: ParsedCSV = {
                headers,
                rows: result.data,
                fileName: file.name,
            };

            setParsedCSV(parsed);

            // Auto-detect LinkedIn column
            const detectedColumn = detectLinkedInColumn(headers, result.data);
            if (detectedColumn) {
                setSelectedColumn(detectedColumn);
            }

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to parse CSV');
            setFileName(null);
        } finally {
            setIsParsing(false);
        }
    };

    const processWithColumn = async (column: string) => {
        if (!parsedCSV) return;

        setIsProcessing(true);
        setError(null);

        try {
            // Extract handles from selected column
            const handles: string[] = [];
            for (const row of parsedCSV.rows) {
                const value = row[column];
                if (value && typeof value === 'string') {
                    const normalized = normalizeLinkedInHandle(value.trim());
                    if (normalized && normalized.length > 0) {
                        handles.push(normalized);
                    }
                }
            }

            if (handles.length === 0) {
                throw new Error(`No valid LinkedIn handles found in column "${column}". Try selecting a different column.`);
            }

            // Track duplicates within CSV
            const seenInCSV = new Set<string>();
            const duplicatesInCSV = new Set<string>();
            const uniqueHandles: string[] = [];

            for (const handle of handles) {
                if (seenInCSV.has(handle)) {
                    duplicatesInCSV.add(handle);
                } else {
                    seenInCSV.add(handle);
                    uniqueHandles.push(handle);
                }
            }

            // Check against database
            const checkResults = await bulkCheckHandles(uniqueHandles);

            // Split into clean and removed
            const clean: string[] = [];
            const removed: ProcessedData['removed'] = [];

            // Add CSV duplicates to removed
            duplicatesInCSV.forEach(handle => {
                removed.push({ handle, reason: 'duplicate' });
            });

            // Process check results
            for (const result of checkResults) {
                if (result.exists) {
                    removed.push({ handle: result.normalized, reason: 'already_contacted' });
                } else {
                    clean.push(result.normalized);
                }
            }

            const finalStats: CSVStats = {
                inputCount: handles.length,
                cleanCount: clean.length,
                alreadyContactedCount: removed.filter(r => r.reason === 'already_contacted').length,
                duplicateCount: removed.filter(r => r.reason === 'duplicate').length,
            };

            setStats(finalStats);
            setProcessedData({ clean, removed });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to process CSV');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleColumnSelect = (column: string) => {
        setSelectedColumn(column);
        setShowColumnDropdown(false);
        processWithColumn(column);
    };

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            if (file.name.endsWith('.csv') || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel') {
                parseCSVFile(file);
            } else {
                setError('Please drop a CSV file');
            }
        }
    }, []);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            parseCSVFile(files[0]);
        }
    };

    const downloadCSV = (handles: string[], filename: string, includeFullUrl: boolean = false) => {
        const header = includeFullUrl ? 'linkedin_url' : 'handle';
        const rows = handles.map(handle =>
            includeFullUrl ? `https://www.linkedin.com/in/${handle}` : handle
        );
        const csvContent = header + '\n' + rows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    };

    const handleDownloadClean = () => {
        if (processedData?.clean) {
            const timestamp = new Date().toISOString().slice(0, 10);
            downloadCSV(processedData.clean, `clean-profiles-${timestamp}.csv`, true);
        }
    };

    const handleDownloadRemoved = () => {
        if (processedData?.removed) {
            const timestamp = new Date().toISOString().slice(0, 10);
            const data = processedData.removed.map(r => r.handle);
            downloadCSV(data, `removed-profiles-${timestamp}.csv`, true);
        }
    };

    const handleReset = () => {
        setFileName(null);
        setStats(null);
        setProcessedData(null);
        setParsedCSV(null);
        setSelectedColumn(null);
        setError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Get preview of values in a column
    const getColumnPreview = (column: string): string => {
        if (!parsedCSV) return '';
        const samples = parsedCSV.rows
            .slice(0, 3)
            .map(row => row[column])
            .filter(Boolean)
            .map(v => v.length > 30 ? v.slice(0, 30) + '...' : v);
        return samples.join(', ');
    };

    return (
        <div className="space-y-4">
            {/* Drop Zone - show when no file parsed */}
            {!parsedCSV && !stats && (
                <div
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${isDragging
                            ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                            : 'border-[#2A2A2A] hover:border-[#808080]'
                        }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv,application/vnd.ms-excel"
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    {isParsing ? (
                        <div className="flex flex-col items-center gap-3">
                            <Loader2 className="w-10 h-10 text-[#0D47A1] animate-spin" />
                            <p className="text-[#F5F5F5]">Parsing {fileName}...</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3">
                            <Upload className="w-10 h-10 text-[#808080]" />
                            <div>
                                <p className="text-[#F5F5F5]">Drop CSV file here or click to upload</p>
                                <p className="text-[#808080] text-sm mt-1">
                                    CSV should contain a column with LinkedIn URLs or handles
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Column Selection - show after parsing but before processing */}
            {parsedCSV && !stats && (
                <div className="space-y-4">
                    {/* File Info */}
                    <div className="flex items-center justify-between p-3 bg-[#1A1A1A] rounded-lg border border-[#2A2A2A]">
                        <div className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-[#808080]" />
                            <span className="text-[#F5F5F5] text-sm">{parsedCSV.fileName}</span>
                            <span className="text-[#808080] text-sm">({parsedCSV.rows.length} rows)</span>
                        </div>
                        <button
                            onClick={handleReset}
                            className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Column Selector */}
                    <div className="space-y-2">
                        <label className="text-sm text-[#B0B0B0]">Select column containing LinkedIn handles:</label>
                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setShowColumnDropdown(!showColumnDropdown)}
                                disabled={isProcessing}
                                className="w-full flex items-center justify-between px-4 py-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-left hover:border-[#808080] transition-colors disabled:opacity-50"
                            >
                                <span className={selectedColumn ? 'text-[#F5F5F5]' : 'text-[#808080]'}>
                                    {selectedColumn || 'Choose a column...'}
                                </span>
                                <ChevronDown className={`w-5 h-5 text-[#808080] transition-transform ${showColumnDropdown ? 'rotate-180' : ''}`} />
                            </button>

                            {showColumnDropdown && (
                                <div className="absolute z-10 w-full mt-1 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                    {parsedCSV.headers.map((header) => (
                                        <button
                                            key={header}
                                            onClick={() => handleColumnSelect(header)}
                                            className="w-full px-4 py-3 text-left hover:bg-[#2A2A2A] transition-colors border-b border-[#2A2A2A] last:border-b-0"
                                        >
                                            <div className="text-[#F5F5F5] text-sm font-medium">{header}</div>
                                            <div className="text-[#808080] text-xs mt-1 truncate">
                                                {getColumnPreview(header) || '(empty)'}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {isProcessing && (
                        <div className="flex items-center justify-center gap-2 py-4">
                            <Loader2 className="w-5 h-5 text-[#0D47A1] animate-spin" />
                            <span className="text-[#808080]">Checking handles against your list...</span>
                        </div>
                    )}
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="flex items-center gap-2 p-3 bg-[#F44336]/10 border border-[#F44336]/30 rounded-lg text-[#F44336]">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                    <span className="text-sm">{error}</span>
                    <button
                        onClick={() => setError(null)}
                        className="ml-auto text-[#F44336] hover:text-[#F44336]/80"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Results */}
            {stats && processedData && (
                <div className="space-y-4">
                    {/* File Info */}
                    <div className="flex items-center justify-between p-3 bg-[#1A1A1A] rounded-lg border border-[#2A2A2A]">
                        <div className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-[#808080]" />
                            <span className="text-[#F5F5F5] text-sm">{fileName}</span>
                            {selectedColumn && (
                                <span className="text-[#808080] text-sm">/ {selectedColumn}</span>
                            )}
                        </div>
                        <button
                            onClick={handleReset}
                            className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="p-4 bg-[#1A1A1A] rounded-lg border border-[#2A2A2A]">
                            <div className="text-2xl font-semibold text-[#F5F5F5]">{stats.inputCount}</div>
                            <div className="text-sm text-[#808080]">Total Input</div>
                        </div>
                        <div className="p-4 bg-[#1A1A1A] rounded-lg border border-[#00C853]/30">
                            <div className="text-2xl font-semibold text-[#00C853]">{stats.cleanCount}</div>
                            <div className="text-sm text-[#808080]">Clean (New)</div>
                        </div>
                        <div className="p-4 bg-[#1A1A1A] rounded-lg border border-[#FFB300]/30">
                            <div className="text-2xl font-semibold text-[#FFB300]">{stats.alreadyContactedCount}</div>
                            <div className="text-sm text-[#808080]">Already Contacted</div>
                        </div>
                        <div className="p-4 bg-[#1A1A1A] rounded-lg border border-[#808080]/30">
                            <div className="text-2xl font-semibold text-[#808080]">{stats.duplicateCount}</div>
                            <div className="text-sm text-[#808080]">Duplicates in CSV</div>
                        </div>
                    </div>

                    {/* Download Buttons */}
                    <div className="flex gap-3">
                        <button
                            onClick={handleDownloadClean}
                            disabled={processedData.clean.length === 0}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-[#00C853] text-white rounded-lg hover:bg-[#00C853]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Download className="w-4 h-4" />
                            Download Clean ({processedData.clean.length})
                        </button>
                        <button
                            onClick={handleDownloadRemoved}
                            disabled={processedData.removed.length === 0}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-[#2A2A2A] text-[#F5F5F5] rounded-lg hover:bg-[#3A3A3A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Download className="w-4 h-4" />
                            Download Removed ({processedData.removed.length})
                        </button>
                    </div>

                    {/* Note */}
                    <p className="text-[#808080] text-sm text-center">
                        CSV cleaning does not save handles to your list. Use Quick Check to save handles.
                    </p>
                </div>
            )}
        </div>
    );
};

export default CSVCleanerSection;
