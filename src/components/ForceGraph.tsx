import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { DependencyGraph, HellMetrics, GraphNode, GraphLink } from '../parsers/types';
import { getDepthMap, getTransitiveCounts } from '../analyzers/metrics';

interface ForceGraphProps {
  graph: DependencyGraph;
  metrics: HellMetrics;
  searchTerm: string;
  onNodeSelect: (nodeName: string | null) => void;
  selectedNode: string | null;
}

const HELL_COLORS = {
  safe: '#22c55e',
  warning: '#eab308',
  danger: '#f97316',
  critical: '#ef4444',
};

export function ForceGraph({ graph, metrics, searchTerm, onNodeSelect, selectedNode }: ForceGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!svgRef.current || graph.nodes.size === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = dimensions;
    const depthMap = getDepthMap(graph);
    const transitiveCounts = getTransitiveCounts(graph);

    const circularNodes = new Set<string>();
    for (const cycle of metrics.circularDependencies) {
      cycle.forEach((n) => circularNodes.add(n));
    }

    const conflictNodes = new Set<string>();
    for (const conflict of metrics.versionConflicts) {
      conflictNodes.add(conflict.name);
    }

    // Build graph data
    const nodes: GraphNode[] = [];
    const links: GraphLink[] = [];
    const nodeIds = new Set<string>();

    for (const [name, node] of graph.nodes) {
      const tc = transitiveCounts.get(name) || 0;
      const depth = depthMap.get(name) || 0;
      const isCircular = circularNodes.has(name);
      const isConflict = conflictNodes.has(name);

      let hellLevel: GraphNode['hellLevel'] = 'safe';
      if (isCircular || isConflict) hellLevel = 'critical';
      else if (tc > graph.nodes.size * 0.2) hellLevel = 'danger';
      else if (depth > 5 || tc > 10) hellLevel = 'warning';

      nodes.push({
        id: name,
        name,
        version: node.version,
        isDirect: node.isDirect,
        transitiveCount: tc,
        depth,
        isCircular,
        isConflict,
        hellLevel,
      });
      nodeIds.add(name);
    }

    for (const edge of graph.edges) {
      const source = typeof edge.source === 'string' ? edge.source : edge.source;
      const target = typeof edge.target === 'string' ? edge.target : edge.target;
      if (nodeIds.has(source) && nodeIds.has(target)) {
        links.push({ source, target });
      }
    }

    // Limit nodes for performance
    const MAX_NODES = 500;
    let displayNodes = nodes;
    let displayLinks = links;

    if (nodes.length > MAX_NODES) {
      // Prioritize: direct deps, circular, conflict, then by transitive count
      displayNodes = nodes
        .sort((a, b) => {
          if (a.isDirect !== b.isDirect) return a.isDirect ? -1 : 1;
          if (a.isCircular !== b.isCircular) return a.isCircular ? -1 : 1;
          if (a.isConflict !== b.isConflict) return a.isConflict ? -1 : 1;
          return b.transitiveCount - a.transitiveCount;
        })
        .slice(0, MAX_NODES);

      const displayNodeIds = new Set(displayNodes.map((n) => n.id));
      displayLinks = links.filter(
        (l) => displayNodeIds.has(l.source as string) && displayNodeIds.has(l.target as string)
      );
    }

    // Create zoom behavior
    const g = svg.append('g');
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Create simulation
    const simulation = d3.forceSimulation<GraphNode>(displayNodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(displayLinks)
        .id((d) => d.id)
        .distance(60)
        .strength(0.3)
      )
      .force('charge', d3.forceManyBody().strength(-120).distanceMax(300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d) => getNodeRadius(d as GraphNode) + 2));

    // Draw links
    const link = g.append('g')
      .selectAll('line')
      .data(displayLinks)
      .join('line')
      .attr('stroke', '#334155')
      .attr('stroke-width', 0.5)
      .attr('stroke-opacity', 0.4);

    // Draw nodes
    const node = g.append('g')
      .selectAll<SVGCircleElement, GraphNode>('circle')
      .data(displayNodes)
      .join('circle')
      .attr('r', (d) => getNodeRadius(d))
      .attr('fill', (d) => HELL_COLORS[d.hellLevel])
      .attr('stroke', (d) => d.isDirect ? '#fff' : 'none')
      .attr('stroke-width', (d) => d.isDirect ? 2 : 0)
      .attr('opacity', 0.85)
      .style('cursor', 'pointer')
      .on('click', (_, d) => {
        onNodeSelect(d.id === selectedNode ? null : d.id);
      });

    // Labels for direct dependencies
    const label = g.append('g')
      .selectAll<SVGTextElement, GraphNode>('text')
      .data(displayNodes.filter((d) => d.isDirect))
      .join('text')
      .text((d) => d.name.length > 20 ? d.name.substring(0, 18) + '...' : d.name)
      .attr('font-size', 10)
      .attr('fill', '#94a3b8')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => getNodeRadius(d) + 14)
      .style('pointer-events', 'none');

    // Tooltip
    const tooltip = d3.select('body').append('div')
      .attr('class', 'graph-tooltip')
      .style('opacity', 0);

    node
      .on('mouseover', (event, d) => {
        tooltip.transition().duration(150).style('opacity', 1);
        tooltip.html(`
          <strong>${d.name}</strong><br/>
          Version: ${d.version}<br/>
          Depth: ${d.depth}<br/>
          Transitive deps: ${d.transitiveCount}<br/>
          ${d.isCircular ? '<span style="color: #ef4444">⚠ Circular dependency</span><br/>' : ''}
          ${d.isConflict ? '<span style="color: #f97316">⚠ Version conflict</span><br/>' : ''}
          ${d.isDirect ? '<span style="color: #22c55e">✓ Direct dependency</span>' : ''}
        `)
          .style('left', (event.pageX + 12) + 'px')
          .style('top', (event.pageY - 10) + 'px');
      })
      .on('mousemove', (event) => {
        tooltip
          .style('left', (event.pageX + 12) + 'px')
          .style('top', (event.pageY - 10) + 'px');
      })
      .on('mouseout', () => {
        tooltip.transition().duration(150).style('opacity', 0);
      });

    // Drag behavior
    const drag = d3.drag<SVGCircleElement, GraphNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    node.call(drag);

    // Tick
    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as GraphNode).x!)
        .attr('y1', (d) => (d.source as GraphNode).y!)
        .attr('x2', (d) => (d.target as GraphNode).x!)
        .attr('y2', (d) => (d.target as GraphNode).y!);

      node
        .attr('cx', (d) => d.x!)
        .attr('cy', (d) => d.y!);

      label
        .attr('x', (d) => d.x!)
        .attr('y', (d) => d.y!);
    });

    // Search highlighting
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      node.attr('opacity', (d) =>
        d.name.toLowerCase().includes(term) ? 1 : 0.15
      );
      link.attr('stroke-opacity', (d) => {
        const s = (d.source as GraphNode).name?.toLowerCase() || '';
        const t = (d.target as GraphNode).name?.toLowerCase() || '';
        return s.includes(term) || t.includes(term) ? 0.6 : 0.05;
      });
      label.attr('opacity', (d) =>
        d.name.toLowerCase().includes(term) ? 1 : 0.1
      );
    }

    // Selected node highlighting
    if (selectedNode) {
      const selectedDeps = new Set<string>();
      const selectedNode_ = graph.nodes.get(selectedNode);
      if (selectedNode_) {
        function collectDeps(name: string) {
          const n = graph.nodes.get(name);
          if (!n) return;
          for (const dep of n.dependencies) {
            if (!selectedDeps.has(dep)) {
              selectedDeps.add(dep);
              collectDeps(dep);
            }
          }
        }
        collectDeps(selectedNode);
      }
      selectedDeps.add(selectedNode);

      node.attr('opacity', (d) => selectedDeps.has(d.id) ? 1 : 0.1);
      link.attr('stroke-opacity', (d) => {
        const s = (d.source as GraphNode).id || (d.source as string);
        const t = (d.target as GraphNode).id || (d.target as string);
        return selectedDeps.has(s) && selectedDeps.has(t) ? 0.8 : 0.03;
      });
    }

    return () => {
      simulation.stop();
      tooltip.remove();
    };
  }, [graph, metrics, dimensions, searchTerm, selectedNode, onNodeSelect]);

  return (
    <div ref={containerRef} className="w-full h-full min-h-[500px] relative">
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="bg-surface rounded-xl"
      />
      {graph.nodes.size > 500 && (
        <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-surface-light/90 rounded-lg text-xs text-gray-400">
          Showing top 500 of {graph.nodes.size} packages
        </div>
      )}
    </div>
  );
}

function getNodeRadius(d: GraphNode): number {
  const base = d.isDirect ? 8 : 4;
  const bonus = Math.min(8, Math.sqrt(d.transitiveCount));
  return base + bonus;
}
