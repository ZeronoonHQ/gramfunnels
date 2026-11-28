import React, { useState, useRef } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle2, Download, Type } from 'lucide-react';
import { contactListsApi, type Contact } from '../../utils/contactListsApi';
import { useToast } from '../../contexts/ToastContext';

interface BulkImportContactsModalProps {
    isOpen: boolean;
    onClose: () => void;
    listId: string;
    listName: string;
    onSuccess: () => void;
}

interface ParsedContact {
    username: string;
    display_name?: string;
    bio?: string;
    followers_count?: number;
    following_count?: number;
    is_verified?: boolean;
    tags?: string;
    notes?: string;
}

const calculateQualityScore = (
    followersCount: number,
    followingCount: number,
    isVerified: boolean,
    bio: string
): number => {
    let score = 50;
    if (followersCount > 100000) score += 15;
    else if (followersCount > 10000) score += 10;
    else if (followersCount > 1000) score += 5;
    if (isVerified) score += 15;
    if (bio && bio.length > 100) score += 10;
    else if (bio && bio.length > 20) score += 5;
    if (followingCount > 0 && followersCount / followingCount > 1) score += 5;
    return Math.min(100, score);
};

export const BulkImportContactsModal: React.FC<BulkImportContactsModalProps> = ({
    isOpen,
    onClose,
    listId,
    listName,
    onSuccess,
}) => {
    const [importMode, setImportMode] = useState<'paste' | 'csv'>('paste');
    const [file, setFile] = useState<File | null>(null);
    const [textInput, setTextInput] = useState('');
    const [parsedContacts, setParsedContacts] = useState<ParsedContact[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successCount, setSuccessCount] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const toast = useToast();

    const downloadTemplate = () => {
        const csvContent = 'username,display_name,bio,followers_count,following_count,is_verified,tags,notes\njohndoe,John Doe,Tech entrepreneur and investor,5000,1200,true,"influencer,tech","Met at conference"\njanedoe,Jane Doe,Marketing expert,12000,800,false,"marketing,potential-client","High priority lead"';
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'contact_import_template.csv';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Template downloaded');
    };

    const parseTextInput = () => {
        if (!textInput.trim()) {
            setError('Please enter some usernames');
            return;
        }

        try {
            const lines = textInput.split('\n').filter(line => line.trim());
            const contacts: ParsedContact[] = [];

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (!trimmedLine) continue;

                // Check if line contains commas (CSV format)
                if (trimmedLine.includes(',')) {
                    const values = trimmedLine.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
                    contacts.push({
                        username: values[0]?.replace('@', '') || '',
                        display_name: values[1] || undefined,
                        bio: values[2] || undefined,
                        followers_count: values[3] ? parseInt(values[3]) : 0,
                        following_count: values[4] ? parseInt(values[4]) : 0,
                        is_verified: values[5]?.toLowerCase() === 'true',
                        tags: values[6] || undefined,
                        notes: values[7] || undefined,
                    });
                } else {
                    // Just username
                    contacts.push({
                        username: trimmedLine.replace('@', ''),
                    });
                }
            }

            if (contacts.length === 0) {
                setError('No valid usernames found');
                return;
            }

            setParsedContacts(contacts);
            setError(null);
        } catch (err) {
            console.error('Error parsing text input:', err);
            setError('Failed to parse input. Please check the format.');
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;

        if (!selectedFile.name.endsWith('.csv')) {
            setError('Please select a CSV file');
            return;
        }

        setFile(selectedFile);
        setError(null);
        parseCSV(selectedFile);
    };

    const parseCSV = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target?.result as string;
                const lines = text.split('\n').filter(line => line.trim());

                if (lines.length < 2) {
                    setError('CSV file is empty or has no data rows');
                    return;
                }

                const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
                const usernameIndex = headers.indexOf('username');

                if (usernameIndex === -1) {
                    setError('CSV must have a "username" column');
                    return;
                }

                const contacts: ParsedContact[] = [];
                for (let i = 1; i < lines.length; i++) {
                    const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));

                    if (!values[usernameIndex]) continue;

                    const contact: ParsedContact = {
                        username: values[usernameIndex],
                        display_name: values[headers.indexOf('display_name')] || undefined,
                        bio: values[headers.indexOf('bio')] || undefined,
                        followers_count: parseInt(values[headers.indexOf('followers_count')]) || 0,
                        following_count: parseInt(values[headers.indexOf('following_count')]) || 0,
                        is_verified: values[headers.indexOf('is_verified')]?.toLowerCase() === 'true',
                        tags: values[headers.indexOf('tags')] || undefined,
                        notes: values[headers.indexOf('notes')] || undefined,
                    };

                    contacts.push(contact);
                }

                if (contacts.length === 0) {
                    setError('No valid contacts found in CSV');
                    return;
                }

                setParsedContacts(contacts);
                setError(null);
            } catch (err) {
                console.error('Error parsing CSV:', err);
                setError('Failed to parse CSV file. Please check the format.');
            }
        };

        reader.onerror = () => {
            setError('Failed to read file');
        };

        reader.readAsText(file);
    };

    const handleImport = async () => {
        if (parsedContacts.length === 0) {
            setError('No contacts to import');
            return;
        }

        setIsUploading(true);
        setError(null);

        try {
            const contacts: Partial<Contact>[] = parsedContacts.map(pc => {
                const followersCount = pc.followers_count || 0;
                const followingCount = pc.following_count || 0;
                const isVerified = pc.is_verified || false;
                const bio = pc.bio || '';
                const tags = pc.tags
                    ? pc.tags.split(';').map(t => t.trim()).filter(t => t.length > 0)
                    : [];

                const qualityScore = calculateQualityScore(
                    followersCount,
                    followingCount,
                    isVerified,
                    bio
                );

                return {
                    username: pc.username,
                    platform_username: pc.username.toLowerCase().replace('@', ''),
                    display_name: pc.display_name || pc.username,
                    bio: bio || null,
                    followers_count: followersCount,
                    following_count: followingCount,
                    is_verified: isVerified,
                    tags: tags,
                    notes: pc.notes || null,
                    quality_score: qualityScore,
                    priority: 'medium',
                    engagement_level: 'unknown',
                    status: 'new',
                    source_type: importMode === 'csv' ? 'csv_import' : 'bulk_paste',
                    profile_data: {},
                    interaction_history: {
                        messages_sent: 0,
                        messages_received: 0,
                        last_message_sent_at: null,
                        last_message_received_at: null,
                        reply_rate: 0,
                        campaigns: [],
                    },
                };
            });

            const result = await contactListsApi.addContacts(listId, contacts);

            setSuccessCount(result.count);
            toast.success(`Successfully imported ${result.count} contacts`);

            setTimeout(() => {
                onSuccess();
                handleClose();
            }, 1500);
        } catch (err: any) {
            console.error('Error importing contacts:', err);
            if (err.message.includes('duplicate')) {
                setError('Some contacts already exist in this list. They were skipped.');
            } else {
                setError(err.message || 'Failed to import contacts. Please try again.');
            }
        } finally {
            setIsUploading(false);
        }
    };

    const handleClose = () => {
        setFile(null);
        setTextInput('');
        setParsedContacts([]);
        setError(null);
        setSuccessCount(null);
        setImportMode('paste');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <div className="flex items-center space-x-3">
                        <div className="p-2 bg-[#0D47A1]/20 rounded-lg">
                            <Upload className="w-5 h-5 text-[#0D47A1]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">Bulk Import Contacts</h2>
                            <p className="text-sm text-[#808080]">Adding to: <span className="text-[#0D47A1]">{listName}</span></p>
                        </div>
                    </div>
                    <button
                        onClick={handleClose}
                        className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150"
                        disabled={isUploading}
                    >
                        <X className="w-4 h-4 text-[#808080]" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Mode Selector */}
                    <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A]">
                        <button
                            onClick={() => setImportMode('paste')}
                            className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-150 flex items-center justify-center space-x-2 ${
                                importMode === 'paste'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                            }`}
                        >
                            <Type className="w-4 h-4" />
                            <span>Paste/Type</span>
                        </button>
                        <button
                            onClick={() => setImportMode('csv')}
                            className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-150 flex items-center justify-center space-x-2 ${
                                importMode === 'csv'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                            }`}
                        >
                            <FileText className="w-4 h-4" />
                            <span>Upload CSV</span>
                        </button>
                    </div>

                    {/* Paste Mode */}
                    {importMode === 'paste' && (
                        <>
                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                <h3 className="text-sm font-medium text-[#F5F5F5] mb-2">Format Options</h3>
                                <div className="text-xs text-[#808080] space-y-1">
                                    <p>• <span className="text-[#B0B0B0]">Simple:</span> One username per line</p>
                                    <p>• <span className="text-[#B0B0B0]">Detailed:</span> username, display_name, bio, followers, following, verified, tags, notes</p>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Paste Usernames or Data
                                </label>
                                <textarea
                                    value={textInput}
                                    onChange={(e) => setTextInput(e.target.value)}
                                    placeholder="johndoe&#10;janedoe, Jane Doe, Marketing expert, 12000, 800, false, marketing;potential-client, High priority&#10;elonmusk"
                                    rows={8}
                                    className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 resize-none font-mono"
                                    disabled={isUploading}
                                />
                                <div className="flex items-center justify-between mt-2">
                                    <p className="text-xs text-[#808080]">
                                        Enter one contact per line
                                    </p>
                                    <button
                                        onClick={parseTextInput}
                                        disabled={!textInput.trim() || isUploading}
                                        className="px-3 py-1.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-xs font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Parse
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                    {/* CSV Mode */}
                    {importMode === 'csv' && (
                        <>
                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <h3 className="text-sm font-medium text-[#F5F5F5] mb-1">
                                            CSV Template
                                        </h3>
                                        <p className="text-xs text-[#808080]">
                                            Download the template to see the required format
                                        </p>
                                    </div>
                                    <button
                                        onClick={downloadTemplate}
                                        className="flex items-center space-x-2 px-3 py-1.5 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg text-sm transition-colors duration-150"
                                    >
                                        <Download className="w-4 h-4" />
                                        <span>Download</span>
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Upload CSV File
                                </label>
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="border-2 border-dashed border-[#2A2A2A] rounded-lg p-8 text-center cursor-pointer hover:border-[#0D47A1] hover:bg-[#0D47A1]/5 transition-colors duration-150"
                                >
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".csv"
                                        onChange={handleFileChange}
                                        className="hidden"
                                        disabled={isUploading}
                                    />
                                    <FileText className="w-12 h-12 mx-auto mb-3 text-[#808080]" />
                                    {file ? (
                                        <>
                                            <p className="text-[#F5F5F5] font-medium mb-1">{file.name}</p>
                                            <p className="text-xs text-[#808080]">
                                                Click to change file
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-[#F5F5F5] font-medium mb-1">
                                                Click to upload CSV file
                                            </p>
                                            <p className="text-xs text-[#808080]">
                                                or drag and drop your file here
                                            </p>
                                        </>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Preview */}
                    {parsedContacts.length > 0 && !successCount && (
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                            <div className="flex items-center space-x-2 mb-3">
                                <CheckCircle2 className="w-5 h-5 text-[#00C853]" />
                                <h3 className="text-sm font-medium text-[#F5F5F5]">
                                    Preview ({parsedContacts.length} contacts)
                                </h3>
                            </div>
                            <div className="max-h-48 overflow-y-auto space-y-2">
                                {parsedContacts.slice(0, 5).map((contact, index) => (
                                    <div
                                        key={index}
                                        className="flex items-center justify-between py-2 px-3 bg-[#1E1E1E] rounded-lg"
                                    >
                                        <div>
                                            <div className="text-sm text-[#F5F5F5]">
                                                {contact.display_name || contact.username}
                                            </div>
                                            <div className="text-xs text-[#808080]">
                                                @{contact.username}
                                            </div>
                                        </div>
                                        <div className="text-xs text-[#808080]">
                                            {contact.followers_count?.toLocaleString() || 0} followers
                                        </div>
                                    </div>
                                ))}
                                {parsedContacts.length > 5 && (
                                    <div className="text-center text-xs text-[#808080] py-2">
                                        +{parsedContacts.length - 5} more contacts
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Success Message */}
                    {successCount !== null && (
                        <div className="bg-[#00C853]/10 border border-[#00C853]/30 rounded-lg p-4">
                            <div className="flex items-start space-x-3">
                                <CheckCircle2 className="w-5 h-5 text-[#00C853] mt-0.5" />
                                <div>
                                    <h3 className="text-sm font-medium text-[#00C853] mb-1">
                                        Import Successful
                                    </h3>
                                    <p className="text-sm text-[#B0B0B0]">
                                        Successfully imported {successCount} contacts to {listName}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Error Message */}
                    {error && (
                        <div className="bg-[#D32F2F]/10 border border-[#D32F2F]/30 rounded-lg p-4">
                            <div className="flex items-start space-x-3">
                                <AlertCircle className="w-5 h-5 text-[#D32F2F] mt-0.5" />
                                <p className="text-sm text-[#D32F2F]">{error}</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end space-x-3 p-6 border-t border-[#2A2A2A]">
                    <button
                        onClick={handleClose}
                        className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150"
                        disabled={isUploading}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleImport}
                        disabled={parsedContacts.length === 0 || isUploading || successCount !== null}
                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                        {isUploading ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>Importing...</span>
                            </>
                        ) : (
                            <>
                                <Upload className="w-4 h-4" />
                                <span>Import {parsedContacts.length > 0 ? `${parsedContacts.length} Contacts` : 'Contacts'}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
