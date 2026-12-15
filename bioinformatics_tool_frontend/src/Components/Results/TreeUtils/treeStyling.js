// Applies formatting to tree labels
export const styleTreeLabels = (
    svgNode,
    { displayFontSize, labelColor, boldLabels, italicLabels }
) => {

    svgNode.querySelectorAll(
        ".phylotree-node-text, .phylotree-node-text tspan"
    ).forEach(label => {

        label.style.fontSize = `${displayFontSize}px`;
        label.style.fill = labelColor;

        // Preserve bold formatting, including CSS priority
        label.style.setProperty(
            "font-weight",
            boldLabels ? "bold" : "normal",
            "important"
        );

        // Preserve italic formatting, including CSS priority
        label.style.setProperty(
            "font-style",
            italicLabels ? "italic" : "normal",
            "important"
        );
    });
};


// Applies branch colours and user-defined isolate names
export const styleTreeBranchesAndRenames = (
    svgNode,
    { branchColor, isolateRenames, isCircular, getOriginalName }
) => {

    // Apply branch colours
    svgNode.querySelectorAll(".branch").forEach(branch => {
        branch.style.stroke = branchColor;
    });

    // Apply tracer colours
    svgNode.querySelectorAll(".branch-tracer").forEach(branch => {
        branch.style.stroke = branchColor;
    });

    // Apply isolate renaming
    svgNode.querySelectorAll(".node").forEach(node => {

        const nodeData = node.__data__;
        const isolateName = getOriginalName(nodeData);
        const label = node.querySelector(".phylotree-node-text");

        if (!isolateName || !label) {
            return;
        }

        const renamed = isolateRenames[isolateName];

        if (renamed) {
            label.textContent = isCircular && renamed.length > 20
                ? `${renamed.slice(0, 17)}...`
                : renamed;
        }
    });
};