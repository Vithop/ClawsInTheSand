import React from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { type AssetMetadata } from './assetCatalog';
import { type SceneTreeNode } from './editorTypes';

interface SceneOutlinerSidebarProps {
  treeNodes: SceneTreeNode[];
  selectedUuid: string | null;
  activeMeta: AssetMetadata;
  onSelectNode: (uuid: string) => void;
  onToggleVisibility: (node: SceneTreeNode) => void;
}

export const SceneOutlinerSidebar: React.FC<SceneOutlinerSidebarProps> = ({
  treeNodes,
  selectedUuid,
  activeMeta,
  onSelectNode,
  onToggleVisibility,
}) => {
  return (
    <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col min-h-0">
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Scene Outliner
        </span>
        <span className="text-[11px] text-slate-500">{treeNodes.length} nodes</span>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-xs">
        {treeNodes.map((node) => {
          const isSelected = node.uuid === selectedUuid;
          return (
            <div
              key={node.uuid}
              onClick={() => onSelectNode(node.uuid)}
              style={{ paddingLeft: `${8 + node.depth * 12}px` }}
              className={`flex items-center justify-between pr-1.5 py-1 rounded cursor-pointer transition ${
                isSelected
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                {node.hasChildren ? (
                  <ChevronDown className="w-3 h-3 shrink-0 text-slate-500" />
                ) : (
                  <ChevronRight className="w-3 h-3 shrink-0 opacity-30" />
                )}
                <span className="truncate font-medium">{node.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] text-slate-500">
                  {node.type === 'Mesh' ? 'M' : 'G'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleVisibility(node);
                  }}
                  className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                  title={node.visible ? 'Hide' : 'Show'}
                >
                  {node.visible ? (
                    <Eye className="w-3 h-3" />
                  ) : (
                    <EyeOff className="w-3 h-3 text-rose-400" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="p-2.5 border-t border-slate-800 bg-slate-950/60 text-[11px] text-slate-400 space-y-1">
        <div className="font-bold text-slate-200">
          {activeMeta.emoji} {activeMeta.label}
        </div>
        <div className="text-[10px] text-sky-300 font-mono truncate">{activeMeta.sourceFile}</div>
        <p className="text-[11px] leading-snug text-slate-400">{activeMeta.description}</p>
      </div>
    </aside>
  );
};
