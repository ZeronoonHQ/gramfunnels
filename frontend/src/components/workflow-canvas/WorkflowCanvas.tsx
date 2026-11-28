// WorkflowCanvas.tsx - Main visual workflow canvas component with execution monitoring
import React, { useCallback, useState, useRef, DragEvent, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactFlow, {
    addEdge,
    Background,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    ConnectionMode,
    useReactFlow,
    ReactFlowProvider,
} from 'reactflow';
import type { Node, Edge, Connection } from 'reactflow';
import 'reactflow/dist/style.css';
import { Loader2, Activity, Variable } from 'lucide-react';

import StartNode from './nodes/StartNode';
import ScrapeConfigNode from './nodes/ScrapeConfigNode';
import DMConfigNode from './nodes/DMConfigNode';
import InfiniteOutreachNode from './nodes/InfiniteOutreachNode';
import SequenceNode from './nodes/SequenceNode';
import ConnectionRequestNode from './nodes/ConnectionRequestNode';
import ViewProfileNode from './nodes/ViewProfileNode';
import NodePalette from './NodePalette';
import NodeConfigPanel from './NodeConfigPanel';
import InfiniteOutreachConfigPanel from './InfiniteOutreachConfigPanel';
import WorkflowExecutionPanel from './WorkflowExecutionPanel';
import VariableManager from './VariableManager';
import type { WorkflowVariable } from './VariableManager';
import WorkflowSetupForm from '../WorkflowSetupForm';
import type { WorkflowTemplate } from './TemplatesPanel';
import { supabase } from '../../lib/supabase';
import { API_BASE_URL } from '../../config/api';

// Define custom node types - all with full backend support
const nodeTypes = {
    start: StartNode,
    scrape: ScrapeConfigNode,
    dm: DMConfigNode,
    infiniteOutreach: InfiniteOutreachNode,
    sequence: SequenceNode,
    connectionRequest: ConnectionRequestNode,
    viewProfile: ViewProfileNode,
};

// Initial nodes (empty - loaded from template)
const initialNodes: Node[] = [];
const initialEdges: Edge[] = [];

interface WorkflowCanvasProps {
    workflowId?: string;
    onSave?: (nodes: Node[], edges: Edge[]) => void;
    onCanvasChange?: (nodes: Node[], edges: Edge[]) => void;
}

const WorkflowCanvasInner: React.FC<WorkflowCanvasProps> = ({ workflowId, onSave, onCanvasChange }) => {
    const navigate = useNavigate();
    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
    const [selectedNode, setSelectedNode] = useState<Node | null>(null);
    const [showWorkflowSetup, setShowWorkflowSetup] = useState(false);
    const [showExecutionPanel, setShowExecutionPanel] = useState(false);
    const [showVariableManager, setShowVariableManager] = useState(false);
    const [workflowVariables, setWorkflowVariables] = useState<WorkflowVariable[]>([]);
    const [selectedTemplate, setSelectedTemplate] = useState<WorkflowTemplate | null>(null);
    const [isLoadingCanvas, setIsLoadingCanvas] = useState(!!workflowId);
    const reactFlowWrapper = useRef<HTMLDivElement>(null);
    const { project } = useReactFlow();
    let nodeId = useRef(1);

    // Notify parent of canvas changes for auto-save
    useEffect(() => {
        if (onCanvasChange && (nodes.length > 0 || edges.length > 0)) {
            onCanvasChange(nodes, edges);
        }
    }, [nodes, edges, onCanvasChange]);

    // Load workflow canvas data if workflowId is provided
    useEffect(() => {
        if (workflowId) {
            loadWorkflowCanvas();
        }
    }, [workflowId]);

    // Poll for live stats updates (every 10 seconds for infinite outreach nodes)
    useEffect(() => {
        if (!workflowId) return;

        // Check if we have an infinite outreach node
        const hasInfiniteNode = nodes.some(node => node.type === 'infiniteOutreach');
        if (!hasInfiniteNode) return;

        const fetchLiveStats = async () => {
            try {
                // Fetch workflow and pool data directly from Supabase
                const [workflowResult, analyticsResult, poolResult] = await Promise.all([
                    supabase
                        .from('workflows')
                        .select('id, status, dm_sending_rate')
                        .eq('id', workflowId)
                        .single(),
                    supabase
                        .from('workflow_analytics')
                        .select('health_status')
                        .eq('workflow_id', workflowId)
                        .eq('window_type', 'realtime')
                        .order('created_at', { ascending: false })
                        .limit(1)
                        .maybeSingle(),
                    supabase
                        .from('workflow_lead_pool')
                        .select('id', { count: 'exact', head: true })
                        .eq('workflow_id', workflowId)
                        .eq('pool_status', 'pending')
                ]);

                const workflow = workflowResult.data;
                const analytics = analyticsResult.data;
                const poolSize = poolResult.count || 0;

                if (workflow) {
                    // Update infinite outreach node with live data
                    setNodes((nds) =>
                        nds.map((node) => {
                            if (node.type === 'infiniteOutreach') {
                                // Determine health indicator emoji
                                let healthIndicator = '🟢'; // STABLE
                                const healthStatus = analytics?.health_status;
                                if (healthStatus === 'slow') healthIndicator = '🟡';
                                else if (healthStatus === 'dead') healthIndicator = '🔴';
                                else if (healthStatus === 'stale') healthIndicator = '⚫';

                                return {
                                    ...node,
                                    data: {
                                        ...node.data,
                                        poolSize: poolSize,
                                        dmSendingRate: workflow.dm_sending_rate || 0,
                                        healthIndicator: healthIndicator,
                                        status: workflow.status || 'unknown'
                                    }
                                };
                            }
                            return node;
                        })
                    );
                }
            } catch (error) {
                console.error('Error fetching live stats:', error);
            }
        };

        // Fetch immediately
        fetchLiveStats();

        // Then poll every 10 seconds
        const interval = setInterval(fetchLiveStats, 10000);

        return () => clearInterval(interval);
    }, [workflowId, nodes.length]); // Re-run when workflowId changes or nodes are added

    const loadWorkflowCanvas = async () => {
        try {
            setIsLoadingCanvas(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const workflow = await response.json();

                // Check if this is an infinite outreach workflow (continuous mode + DM enabled)
                if (workflow.continuous_mode && workflow.dm_config?.enabled) {
                    // Create single InfiniteOutreachNode
                    const infiniteNode: Node = {
                        id: 'infinite-1',
                        type: 'infiniteOutreach',
                        position: { x: 400, y: 200 },
                        data: {
                            workflowName: workflow.name || 'Untitled Workflow',
                            accountUsername: workflow.social_accounts?.username || 'Unknown',
                            platform: workflow.social_accounts?.platforms?.name || 'twitter',
                            healthIndicator: '🟢',  // Will be updated by live stats
                            poolSize: workflow.pool_current_size || 0,
                            targetPoolSize: workflow.lead_pool_config?.target_pool_size || 150,
                            dmSendingRate: workflow.dm_sending_rate || 0,
                            status: workflow.status || 'draft',
                            onConfigure: () => setSelectedNode(infiniteNode)
                        }
                    };

                    setNodes([infiniteNode]);
                    setEdges([]);
                } else {
                    // Legacy: Load canvas data if available (3-node flow)
                    if (workflow.canvas_data?.nodes && workflow.canvas_data?.edges) {
                        setNodes(workflow.canvas_data.nodes);
                        setEdges(workflow.canvas_data.edges);
                    }
                }

                // Load workflow variables if available
                if (workflow.variables && Array.isArray(workflow.variables)) {
                    setWorkflowVariables(workflow.variables);
                }
            }
        } catch (error) {
            console.error('Error loading workflow canvas:', error);
        } finally {
            setIsLoadingCanvas(false);
        }
    };

    // Handle new connections between nodes
    const onConnect = useCallback(
        (params: Connection) => {
            setEdges((eds) => addEdge(params, eds));
        },
        [setEdges]
    );

    // Handle node selection
    const onNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
        setSelectedNode(node);
    }, []);

    // Handle canvas click (deselect nodes)
    const onPaneClick = useCallback(() => {
        setSelectedNode(null);
    }, []);

    // Handle drag start from palette
    const onDragStart = (event: DragEvent, nodeType: string, subType: string, label: string) => {
        event.dataTransfer.setData('application/reactflow', JSON.stringify({ nodeType, subType, label }));
        event.dataTransfer.effectAllowed = 'move';
    };

    // Handle drop on canvas
    const onDrop = useCallback(
        (event: DragEvent) => {
            event.preventDefault();

            const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();
            if (!reactFlowBounds) return;

            const data = event.dataTransfer.getData('application/reactflow');
            if (!data) return;

            const { nodeType, subType, label } = JSON.parse(data);

            const position = project({
                x: event.clientX - reactFlowBounds.left,
                y: event.clientY - reactFlowBounds.top,
            });

            const newNode: Node = {
                id: `${nodeType}-${++nodeId.current}`,
                type: nodeType,
                position,
                data: {
                    label,
                    [`${nodeType}Type`]: subType,
                    config: {},
                },
            };

            setNodes((nds) => nds.concat(newNode));
        },
        [project, setNodes]
    );

    const onDragOver = useCallback((event: DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    // Handle template selection - now opens WorkflowSetupForm instead of loading nodes
    const handleSelectTemplate = useCallback((template: WorkflowTemplate) => {
        setSelectedTemplate(template);
        setShowWorkflowSetup(true);
        setSelectedNode(null);
    }, []);

    // Update node data
    const handleNodeUpdate = useCallback(
        (nodeId: string, data: any) => {
            setNodes((nds) =>
                nds.map((node) => (node.id === nodeId ? { ...node, data } : node))
            );
        },
        [setNodes]
    );

    // Close config panel
    const handleCloseConfig = useCallback(() => {
        setSelectedNode(null);
    }, []);

    // Save workflow
    const handleSave = useCallback(() => {
        if (onSave) {
            onSave(nodes, edges);
        }
    }, [nodes, edges, onSave]);

    // Save variables to workflow
    const handleSaveVariables = useCallback(async () => {
        if (!workflowId) return;

        try {
            const { error } = await supabase
                .from('workflows')
                .update({ variables: workflowVariables })
                .eq('id', workflowId);

            if (error) throw error;

            console.log('Variables saved successfully');
        } catch (error) {
            console.error('Error saving variables:', error);
        }
    }, [workflowId, workflowVariables]);

    // Skeleton Loading State
    if (isLoadingCanvas) {
        return (
            <div className="w-full h-full bg-[#0A0A0A] flex">
                {/* Left Palette Skeleton */}
                <div className="w-80 bg-[#0F0F0F] border-r border-[#2A2A2A] p-6">
                    <div className="space-y-6">
                        {/* Header Skeleton */}
                        <div className="space-y-2">
                            <div className="h-6 bg-[#1A1A1A] rounded animate-pulse" />
                            <div className="h-4 bg-[#1A1A1A] rounded w-3/4 animate-pulse" />
                        </div>

                        {/* Node Cards Skeleton */}
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="bg-[#1A1A1A] rounded-lg p-4 space-y-3 animate-pulse">
                                <div className="flex items-center space-x-2">
                                    <div className="w-8 h-8 bg-[#2A2A2A] rounded" />
                                    <div className="flex-1 h-4 bg-[#2A2A2A] rounded" />
                                </div>
                                <div className="h-3 bg-[#2A2A2A] rounded w-2/3" />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Canvas Skeleton */}
                <div className="flex-1 h-full relative bg-[#0A0A0A]">
                    {/* Dot pattern background */}
                    <div
                        className="absolute inset-0 opacity-30"
                        style={{
                            backgroundImage: 'radial-gradient(circle, #2A2A2A 1px, transparent 1px)',
                            backgroundSize: '20px 20px'
                        }}
                    />

                    {/* Loading spinner and text */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <Loader2 className="w-12 h-12 text-[#1D9BF0] animate-spin mb-4" />
                        <p className="text-gray-400 text-sm">Loading workflow canvas...</p>
                    </div>

                    {/* Node Skeletons */}
                    <div className="absolute top-20 left-1/2 transform -translate-x-1/2 space-y-8">
                        {/* Start Node Skeleton */}
                        <div className="w-80 h-32 bg-[#1A1A1A] rounded-lg border-2 border-[#2A2A2A] animate-pulse">
                            <div className="h-10 bg-[#2A2A2A] rounded-t-lg" />
                            <div className="p-4 space-y-2">
                                <div className="h-3 bg-[#2A2A2A] rounded w-3/4" />
                                <div className="h-3 bg-[#2A2A2A] rounded w-1/2" />
                            </div>
                        </div>

                        {/* Connection Line */}
                        <div className="w-1 h-12 bg-[#2A2A2A] mx-auto animate-pulse" />

                        {/* Second Node Skeleton */}
                        <div className="w-80 h-32 bg-[#1A1A1A] rounded-lg border-2 border-[#2A2A2A] animate-pulse">
                            <div className="h-10 bg-[#2A2A2A] rounded-t-lg" />
                            <div className="p-4 space-y-2">
                                <div className="h-3 bg-[#2A2A2A] rounded w-2/3" />
                                <div className="h-3 bg-[#2A2A2A] rounded w-3/4" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-full bg-[#0A0A0A] flex">
            {/* Left Palette */}
            <NodePalette onDragStart={onDragStart} onSelectTemplate={handleSelectTemplate} />

            {/* Canvas */}
            <div ref={reactFlowWrapper} className="flex-1 h-full relative">
                {/* Floating Control Buttons */}
                {workflowId && (
                    <div className="absolute top-4 right-4 z-50 flex gap-2">
                        {/* Variable Manager Button */}
                        <button
                            onClick={() => setShowVariableManager(!showVariableManager)}
                            className="px-4 py-2 bg-[#A855F7] text-white rounded-lg shadow-lg hover:bg-[#9333EA] transition-all flex items-center gap-2 font-medium"
                            style={{
                                boxShadow: '0 4px 12px rgba(168, 85, 247, 0.4)'
                            }}
                        >
                            <Variable className="w-4 h-4" />
                            Variables
                        </button>

                        {/* Execution Monitor Button */}
                        <button
                            onClick={() => setShowExecutionPanel(!showExecutionPanel)}
                            className="px-4 py-2 bg-[#1D9BF0] text-white rounded-lg shadow-lg hover:bg-[#1a8cd8] transition-all flex items-center gap-2 font-medium"
                            style={{
                                boxShadow: '0 4px 12px rgba(29, 155, 240, 0.4)'
                            }}
                        >
                            <Activity className="w-4 h-4" />
                            Execution Monitor
                        </button>
                    </div>
                )}

                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onNodeClick={onNodeClick}
                    onPaneClick={onPaneClick}
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    nodeTypes={nodeTypes}
                    connectionMode={ConnectionMode.Loose}
                    fitView
                    proOptions={{ hideAttribution: true }}
                    defaultEdgeOptions={{
                        type: 'smoothstep',
                        animated: true,
                        style: {
                            stroke: '#6366f1',
                            strokeWidth: 2,
                        },
                        markerEnd: {
                            type: 'arrowclosed',
                            color: '#6366f1',
                            width: 20,
                            height: 20,
                        },
                    }}
                >
                    <Background
                        color="#2A2A2A"
                        gap={20}
                        size={1}
                        className="bg-[#0A0A0A]"
                    />
                    <Controls
                        className="!bg-[#1A1A1A] !border-[#2A2A2A] !shadow-lg"
                        style={{
                            borderRadius: '8px',
                            overflow: 'hidden',
                        }}
                    />
                    <MiniMap
                        className="!bg-[#1A1A1A] !border-2 !border-[#2A2A2A] !shadow-xl !rounded-lg"
                        nodeColor={(node) => {
                            switch (node.type) {
                                case 'start': return '#16A34A';
                                case 'scrape': return '#FF6B35';
                                case 'dm': return '#1D9BF0';
                                case 'sequence': return '#A855F7';
                                case 'connectionRequest': return '#0A66C2';
                                case 'viewProfile': return '#10B981';
                                case 'infiniteOutreach': return '#8B5CF6';
                                default: return '#4A4A4A';
                            }
                        }}
                        maskColor="rgba(10, 10, 10, 0.8)"
                    />
                </ReactFlow>
            </div>

            {/* Right Config Panel */}
            {selectedNode && selectedNode.type === 'infiniteOutreach' && workflowId ? (
                <InfiniteOutreachConfigPanel
                    workflowId={workflowId}
                    onClose={handleCloseConfig}
                />
            ) : selectedNode && (
                <NodeConfigPanel
                    node={selectedNode}
                    onClose={handleCloseConfig}
                    onUpdate={handleNodeUpdate}
                />
            )}

            {/* Execution Monitor Panel (Right Side) */}
            {workflowId && (
                <WorkflowExecutionPanel
                    workflowId={workflowId}
                    isOpen={showExecutionPanel}
                    onClose={() => setShowExecutionPanel(false)}
                />
            )}

            {/* Variable Manager Panel (Left Side) */}
            {workflowId && showVariableManager && (
                <>
                    {/* Overlay */}
                    <div
                        onClick={() => setShowVariableManager(false)}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: 'rgba(0,0,0,0.5)',
                            zIndex: 998
                        }}
                    />
                    {/* Panel */}
                    <div
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            width: '400px',
                            height: '100vh',
                            zIndex: 999,
                            boxShadow: '4px 0 20px rgba(0,0,0,0.3)'
                        }}
                    >
                        <VariableManager
                            workflowId={workflowId}
                            variables={workflowVariables}
                            onChange={setWorkflowVariables}
                            onSave={handleSaveVariables}
                        />
                    </div>
                </>
            )}

            {/* Workflow Setup Form Modal */}
            {showWorkflowSetup && selectedTemplate && (
                <WorkflowSetupForm
                    isOpen={showWorkflowSetup}
                    template={selectedTemplate}
                    onClose={() => {
                        setShowWorkflowSetup(false);
                        setSelectedTemplate(null);
                    }}
                    onSuccess={(workflow) => {
                        setShowWorkflowSetup(false);
                        setSelectedTemplate(null);
                        // Navigate to the newly created workflow's canvas
                        if (workflow?.id) {
                            navigate(`/workflows/${workflow.id}/edit`);
                        } else {
                            // Fallback to dashboard if no workflow ID
                            navigate('/workflows');
                        }
                    }}
                />
            )}
        </div>
    );
};

// Wrapper with ReactFlowProvider
const WorkflowCanvas: React.FC<WorkflowCanvasProps> = (props) => {
    return (
        <ReactFlowProvider>
            <WorkflowCanvasInner {...props} />
        </ReactFlowProvider>
    );
};

export default WorkflowCanvas;
