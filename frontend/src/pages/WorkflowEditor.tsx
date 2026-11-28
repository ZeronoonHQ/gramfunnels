// WorkflowEditor.tsx - Visual Workflow Editor Page
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Node, Edge } from 'reactflow';
import { ArrowLeft, Loader2, Save, Check, Clock } from 'lucide-react';
import WorkflowCanvas from '../components/workflow-canvas/WorkflowCanvas';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';

type SaveStatus = 'saved' | 'saving' | 'unsaved';

const WorkflowEditor: React.FC = () => {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [workflowName, setWorkflowName] = useState('');
    const [isLoading, setIsLoading] = useState(!!id);
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const currentNodesRef = useRef<Node[]>([]);
    const currentEdgesRef = useRef<Edge[]>([]);

    // Load workflow if editing
    useEffect(() => {
        if (id) {
            loadWorkflow();
        }
    }, [id]);

    const loadWorkflow = async () => {
        try {
            setIsLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const workflow = await response.json();
                setWorkflowName(workflow.name || 'Untitled Workflow');
            } else {
                throw new Error('Failed to load workflow');
            }
        } catch (error) {
            console.error('Error loading workflow:', error);
            showErrorToast('Failed to load workflow');
            navigate('/workflows');
        } finally {
            setIsLoading(false);
        }
    };

    // Save workflow function
    const saveWorkflow = useCallback(async (nodes: Node[], edges: Edge[], isAutoSave = false) => {
        try {
            setSaveStatus('saving');
            setIsSaving(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // Prepare workflow data
            const workflowData = {
                name: workflowName,
                canvas_data: {
                    nodes,
                    edges
                }
                // Don't include status - preserve existing workflow status
            };

            const url = id
                ? `${API_BASE_URL}/workflows/${id}`
                : `${API_BASE_URL}/workflows`;

            const method = id ? 'PATCH' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(workflowData)
            });

            if (response.ok) {
                setSaveStatus('saved');
                setLastSaved(new Date());
                if (!isAutoSave) {
                    showSuccessToast('Workflow saved successfully');
                }
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to save workflow');
            }
        } catch (error: any) {
            console.error('Error saving workflow:', error);
            setSaveStatus('unsaved');
            if (!isAutoSave) {
                showErrorToast(error.message || 'Failed to save workflow');
            }
        } finally {
            setIsSaving(false);
        }
    }, [workflowName, id, showSuccessToast, showErrorToast]);

    // Auto-save with debouncing (save after 2 seconds of inactivity)
    const handleCanvasChange = useCallback((nodes: Node[], edges: Edge[]) => {
        // Update refs
        currentNodesRef.current = nodes;
        currentEdgesRef.current = edges;

        // Mark as unsaved
        setSaveStatus('unsaved');

        // Clear existing timeout
        if (autoSaveTimeoutRef.current) {
            clearTimeout(autoSaveTimeoutRef.current);
        }

        // Set new timeout for auto-save
        autoSaveTimeoutRef.current = setTimeout(() => {
            if (id) { // Only auto-save for existing workflows
                saveWorkflow(nodes, edges, true);
            }
        }, 2000); // 2 second debounce
    }, [id, saveWorkflow]);

    // Manual save handler
    const handleManualSave = useCallback(() => {
        if (autoSaveTimeoutRef.current) {
            clearTimeout(autoSaveTimeoutRef.current);
        }
        saveWorkflow(currentNodesRef.current, currentEdgesRef.current, false);
    }, [saveWorkflow]);

    // Legacy onSave handler for compatibility
    const handleSave = useCallback((nodes: Node[], edges: Edge[]) => {
        currentNodesRef.current = nodes;
        currentEdgesRef.current = edges;
        saveWorkflow(nodes, edges, false);
    }, [saveWorkflow]);

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (autoSaveTimeoutRef.current) {
                clearTimeout(autoSaveTimeoutRef.current);
            }
        };
    }, []);

    if (isLoading) {
        return (
            <div className="h-screen bg-[#0A0A0A] flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-12 h-12 text-[#1D9BF0] animate-spin mx-auto mb-4" />
                    <p className="text-gray-400">Loading workflow...</p>
                </div>
            </div>
        );
    }

    // Format last saved time
    const getLastSavedText = () => {
        if (!lastSaved) return '';
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - lastSaved.getTime()) / 1000);

        if (diffInSeconds < 60) return 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="h-screen bg-[#0A0A0A] flex flex-col">
            {/* Toolbar */}
            <div className="bg-[#1A1A1A] border-b border-[#2A2A2A] px-6 py-4 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <button
                        onClick={() => navigate('/workflows')}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        title="Back to Workflows"
                    >
                        <ArrowLeft className="w-5 h-5 text-gray-400" />
                    </button>
                    <div>
                        <h1 className="text-white text-lg font-semibold">
                            {id ? workflowName || 'Edit Workflow' : 'Create New Workflow'}
                        </h1>
                        <p className="text-xs text-gray-400">
                            {id ? 'View and manage your workflow canvas' : 'Select a template to get started'}
                        </p>
                    </div>
                </div>

                {/* Save Controls - Compact */}
                {id && (
                    <div className="flex items-center space-x-3">
                        {/* Save Status Indicator */}
                        <div className="flex items-center space-x-2 text-xs text-gray-400">
                            {saveStatus === 'saved' && (
                                <>
                                    <Check className="w-3.5 h-3.5 text-green-500" />
                                    <span>Saved {lastSaved && `• ${getLastSavedText()}`}</span>
                                </>
                            )}
                            {saveStatus === 'saving' && (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                                    <span>Saving...</span>
                                </>
                            )}
                            {saveStatus === 'unsaved' && (
                                <>
                                    <Clock className="w-3.5 h-3.5 text-yellow-500" />
                                    <span className="text-yellow-500">Unsaved</span>
                                </>
                            )}
                        </div>

                        {/* Manual Save Button */}
                        <button
                            onClick={handleManualSave}
                            disabled={isSaving || saveStatus === 'saved'}
                            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-colors text-sm ${
                                isSaving || saveStatus === 'saved'
                                    ? 'bg-[#2A2A2A] text-gray-500 cursor-not-allowed'
                                    : 'bg-[#1D9BF0] hover:bg-[#1A8CD8] text-white'
                            }`}
                        >
                            {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Save className="w-3.5 h-3.5" />
                            )}
                            <span className="font-medium">
                                {isSaving ? 'Saving...' : 'Save'}
                            </span>
                        </button>
                    </div>
                )}
            </div>

            {/* Canvas */}
            <div className="flex-1">
                <WorkflowCanvas
                    workflowId={id}
                    onSave={handleSave}
                    onCanvasChange={handleCanvasChange}
                />
            </div>
        </div>
    );
};

export default WorkflowEditor;
