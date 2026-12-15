// Applies clade and isolate highlights to the rendered tree
export const applyTreeHighlights = ({
    svgNode,
    internalNodes,
    highlightedClades,
    highlightedIsolates,
    getCladeId,
    highlightBranchWidth,
    highlightTracerWidth
}) => {

    // Handles colouring of a full clade
    Object.entries(highlightedClades).forEach(([cladeId, color]) => {

        const cladeNode = internalNodes.find(
            node => getCladeId(node) === cladeId
        );

        if (!cladeNode) {
            return;
        }

        const descendants = new Set(cladeNode.descendants());

        // Colour every branch within the clade
        svgNode.querySelectorAll(".branch").forEach(branch => {

            const branchData = branch.__data__;

            if (branchData && descendants.has(branchData.target)) {
                branch.style.stroke = color;
                branch.style.strokeWidth = `${highlightBranchWidth}px`;
            }
        });

        // Colour internal branching nodes within the clade
        svgNode.querySelectorAll(".internal-node").forEach(internalNode => {

            const nodeData = internalNode.__data__;

            if (nodeData && descendants.has(nodeData)) {

                const symbol = internalNode.querySelector(".tree-node-symbol");

                if (symbol) {
                    symbol.style.fill = color;
                    symbol.style.stroke = color;
                }
            }
        });

        // Colour all isolate labels and tracers within the clade
        svgNode.querySelectorAll(".node").forEach(tipNode => {

            const nodeData = tipNode.__data__;

            if (!nodeData || !descendants.has(nodeData)) {
                return;
            }

            const label = tipNode.querySelector(".phylotree-node-text");
            const tracer = tipNode.querySelector(".branch-tracer");

            if (label) {
                label.style.fill = color;
                label.style.fontWeight = "bold";
            }

            if (tracer) {
                tracer.style.stroke = color;
                tracer.style.strokeWidth = `${highlightTracerWidth}px`;
            }
        });
    });

    // Handles isolate colouring
    Object.entries(highlightedIsolates).forEach(([isolateName, color]) => {

        const node = svgNode.querySelector(
            `[data-node-name="${CSS.escape(isolateName)}"]`
        );

        if (!node) {
            return;
        }

        const label = node.querySelector(".phylotree-node-text");
        const tracer = node.querySelector(".branch-tracer");
        const tipData = node.__data__;

        // Colour the label
        if (label) {
            label.style.fill = color;
            label.style.fontWeight = "bold";
        }

        // Colour the tracer line
        if (tracer) {
            tracer.style.stroke = color;
            tracer.style.strokeWidth = `${highlightTracerWidth}px`;
        }

        // Colour the immediate ancestral node
        if (tipData && tipData.parent) {

            svgNode.querySelectorAll(".internal-node").forEach(internalNode => {

                if (internalNode.__data__ === tipData.parent) {

                    const symbol = internalNode.querySelector(
                        ".tree-node-symbol"
                    );

                    if (symbol) {
                        symbol.style.fill = color;
                        symbol.style.stroke = color;
                    }
                }
            });
        }

        // Colour the isolate branch
        if (tipData) {

            svgNode.querySelectorAll(".branch").forEach(branch => {

                const branchData = branch.__data__;

                if (branchData && branchData.target === tipData) {
                    branch.style.stroke = color;
                    branch.style.strokeWidth = `${highlightBranchWidth}px`;
                }
            });
        }
    });
};