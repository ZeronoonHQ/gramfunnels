// WorkflowThumbnail.tsx - Miniature workflow canvas preview
import React from 'react';
import { Workflow, GitBranch } from 'lucide-react';

interface WorkflowThumbnailProps {
    canvasData?: {
        nodes: any[];
        edges: any[];
    };
}

const WorkflowThumbnail: React.FC<WorkflowThumbnailProps> = ({ canvasData }) => {
    // If no canvas data, show placeholder
    if (!canvasData || !canvasData.nodes || canvasData.nodes.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0A0A0A] to-[#1A1A1A]">
                <div className="text-center">
                    <Workflow className="w-12 h-12 text-[#333333] mx-auto mb-2" />
                    <p className="text-xs text-[#666666]">No canvas data</p>
                </div>
            </div>
        );
    }

    // Calculate bounding box for nodes (with node width/height consideration)
    const nodeWidth = 280;
    const nodeHeight = 120;

    const nodePositions = canvasData.nodes.map(node => ({
        x: node.position?.x || 0,
        y: node.position?.y || 0,
    }));

    const minX = Math.min(...nodePositions.map(p => p.x));
    const maxX = Math.max(...nodePositions.map(p => p.x)) + nodeWidth;
    const minY = Math.min(...nodePositions.map(p => p.y));
    const maxY = Math.max(...nodePositions.map(p => p.y)) + nodeHeight;

    const contentWidth = maxX - minX + 100; // Add padding
    const contentHeight = maxY - minY + 100;

    // Calculate scale to fit thumbnail (with aspect ratio preservation)
    const thumbnailWidth = 400;
    const thumbnailHeight = 160;
    const scale = Math.min(thumbnailWidth / contentWidth, thumbnailHeight / contentHeight, 0.5);

    // Node configuration
    const nodeConfig: Record<string, { color: string; borderColor: string; label: string }> = {
        start: {
            color: '#16A34A',
            borderColor: '#15803D',
            label: 'Start'
        },
        scrape: {
            color: '#F97316',
            borderColor: '#EA580C',
            label: 'Scrape'
        },
        dm: {
            color: '#1D9BF0',
            borderColor: '#0284C7',
            label: 'Send DMs'
        },
    };

    return (
        <div className="w-full h-full overflow-hidden bg-[#0D0D0D] relative flex items-center justify-center">
            {/* Subtle dot pattern background */}
            <div
                className="absolute inset-0 opacity-[0.15]"
                style={{
                    backgroundImage: 'radial-gradient(circle, #333333 1px, transparent 1px)',
                    backgroundSize: '16px 16px'
                }}
            />

            {/* Workflow visualization container */}
            <div
                className="relative"
                style={{
                    transform: `scale(${scale})`,
                    transformOrigin: 'center center',
                    width: contentWidth,
                    height: contentHeight
                }}
            >
                <svg
                    className="absolute inset-0"
                    width={contentWidth}
                    height={contentHeight}
                    style={{ overflow: 'visible' }}
                >
                    {/* Render connection lines */}
                    {canvasData.edges?.map((edge, index) => {
                        const sourceNode = canvasData.nodes.find(n => n.id === edge.source);
                        const targetNode = canvasData.nodes.find(n => n.id === edge.target);

                        if (!sourceNode || !targetNode) return null;

                        const sourceX = (sourceNode.position?.x || 0) - minX + 50 + nodeWidth / 2;
                        const sourceY = (sourceNode.position?.y || 0) - minY + 50 + nodeHeight;
                        const targetX = (targetNode.position?.x || 0) - minX + 50 + nodeWidth / 2;
                        const targetY = (targetNode.position?.y || 0) - minY + 50;

                        // Calculate control points for curved path
                        const midY = (sourceY + targetY) / 2;

                        return (
                            <g key={`edge-${index}`}>
                                <path
                                    d={`M ${sourceX} ${sourceY} C ${sourceX} ${midY}, ${targetX} ${midY}, ${targetX} ${targetY}`}
                                    stroke="#444444"
                                    strokeWidth="2"
                                    fill="none"
                                    opacity="0.6"
                                />
                                {/* Connection dots */}
                                <circle cx={sourceX} cy={sourceY} r="3" fill="#666666" />
                                <circle cx={targetX} cy={targetY} r="3" fill="#666666" />
                            </g>
                        );
                    })}
                </svg>

                {/* Render node cards */}
                {canvasData.nodes.map((node, index) => {
                    const x = (node.position?.x || 0) - minX + 50;
                    const y = (node.position?.y || 0) - minY + 50;
                    const config = nodeConfig[node.type || 'start'] || nodeConfig.start;

                    return (
                        <div
                            key={`node-${index}`}
                            className="absolute rounded-lg overflow-hidden"
                            style={{
                                left: x,
                                top: y,
                                width: nodeWidth,
                                height: nodeHeight,
                                border: `2px solid ${config.borderColor}`,
                                backgroundColor: '#1A1A1A'
                            }}
                        >
                            {/* Node header */}
                            <div
                                className="px-3 py-2 text-white text-sm font-medium flex items-center space-x-2"
                                style={{
                                    backgroundColor: config.color,
                                    height: '36px'
                                }}
                            >
                                <div className="w-2 h-2 bg-white rounded-full" />
                                <span className="truncate text-xs">{node.data?.label || config.label}</span>
                            </div>

                            {/* Node content - simplified */}
                            <div className="px-3 py-2 text-[10px] text-[#808080] space-y-1">
                                {node.type === 'scrape' && (
                                    <>
                                        <div className="text-[#666666]">Lead Collection</div>
                                        {node.data?.keywords && (
                                            <div className="text-[#888888] truncate">Keywords: {node.data.keywords.slice(0, 2).join(', ')}</div>
                                        )}
                                    </>
                                )}
                                {node.type === 'dm' && (
                                    <>
                                        <div className="text-[#666666]">Auto-send Messages</div>
                                        <div className="text-[#888888] truncate">Templates: {node.data?.templates?.length || 0}</div>
                                    </>
                                )}
                                {node.type === 'start' && (
                                    <>
                                        <div className="text-[#666666]">Workflow Start</div>
                                        <div className="text-[#888888]">Auto-scheduled</div>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Node count badge */}
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-[#1A1A1A]/95 border border-[#333333] rounded text-[10px] text-[#808080] flex items-center space-x-1 backdrop-blur-sm">
                <GitBranch className="w-3 h-3" />
                <span>{canvasData.nodes.length} nodes</span>
            </div>
        </div>
    );
};

export default WorkflowThumbnail;
