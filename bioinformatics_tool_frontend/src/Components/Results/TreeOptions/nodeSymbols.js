// Rotates symbols to follow their exact radial position
export const rotateRadialSymbols = (svgNode, radialCentre) => {

    if (!Number.isFinite(radialCentre)) {
        console.warn("Radial tree centre unavailable");
        return;
    }

    svgNode.querySelectorAll(".internal-node, .node").forEach(nodeGroup => {

        const symbol = nodeGroup.querySelector(".tree-node-symbol");

        if (!symbol || symbol.tagName.toLowerCase() === "circle") {
            return;
        }

        const nodeData = nodeGroup.__data__;

        if (
            !nodeData ||
            !Number.isFinite(nodeData.screen_x) ||
            !Number.isFinite(nodeData.screen_y)
        ) {
            return;
        }

        // Actual node position in phylotree's SVG coordinates
        const x = nodeData.screen_x;
        const y = nodeData.screen_y;

        // Calculate direction from the tree centre
        const dx = x - radialCentre;
        const dy = y - radialCentre;

        if (Math.hypot(dx, dy) < 0.001) {
            return;
        }

        // Angle measured clockwise from the positive X axis
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);

        // Our symbols are drawn pointing upwards by default
        const rotation = angle + 90;

        // Find the original symbol centre
        const originalCircle = nodeGroup.querySelector(
            "circle:not(.tree-node-symbol)"
        );

        const cx = Number(originalCircle?.getAttribute("cx") || 0);
        const cy = Number(originalCircle?.getAttribute("cy") || 0);

        // Apply rotation using a separate SVG group.
        // This preserves any existing transform on the symbol.
        const wrapper = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "g"
        );

        wrapper.setAttribute(
            "transform",
            `rotate(${rotation} ${cx} ${cy})`
        );

        symbol.parentNode.insertBefore(wrapper, symbol);
        wrapper.appendChild(symbol);

    });
};

// Creates configurable node symbols for internal and external nodes
export const applyNodeSymbols = (svgNode, tipScale, options) => {

    const svgNS = "http://www.w3.org/2000/svg";

    // Creates an SVG symbol with the requested shape
    const createSymbol = (shape, size, color, cx, cy, customImage) => {

        let symbol;

        switch (shape) {

            case "custom":
                if (!customImage) {
                    // Fall back to a circle if no image has been uploaded
                    symbol = document.createElementNS(svgNS, "circle");

                    symbol.setAttribute("cx", cx);
                    symbol.setAttribute("cy", cy);
                    symbol.setAttribute("r", size);

                    break;
                }

                symbol = document.createElementNS(svgNS, "image");

                symbol.setAttribute("x", cx - size);
                symbol.setAttribute("y", cy - size);

                symbol.setAttribute("width", size * 2);
                symbol.setAttribute("height", size * 2);

                // Embed the user's uploaded symbol
                symbol.setAttribute("href", customImage);

                symbol.setAttribute(
                    "preserveAspectRatio",
                    "xMidYMid meet"
                );

                break;

            case "square":
                symbol = document.createElementNS(svgNS, "rect");

                symbol.setAttribute("x", cx - size);
                symbol.setAttribute("y", cy - size);
                symbol.setAttribute("width", size * 2);
                symbol.setAttribute("height", size * 2);

                break;

            case "triangle":
                symbol = document.createElementNS(svgNS, "polygon");

                symbol.setAttribute(
                    "points",
                    `${cx},${cy - size} ` +
                    `${cx - size},${cy + size} ` +
                    `${cx + size},${cy + size}`
                );

                break;

            case "diamond":
                symbol = document.createElementNS(svgNS, "polygon");

                symbol.setAttribute(
                    "points",
                    `${cx},${cy - size} ` +
                    `${cx + size},${cy} ` +
                    `${cx},${cy + size} ` +
                    `${cx - size},${cy}`
                );

                break;

            case "circle":
            default:
                symbol = document.createElementNS(svgNS, "circle");

                symbol.setAttribute("cx", cx);
                symbol.setAttribute("cy", cy);
                symbol.setAttribute("r", size);

                break;
        }

        symbol.setAttribute("class", "tree-node-symbol");

        // Colour applies to built-in shapes.
        // Custom images preserve their uploaded colours.
        if (shape !== "custom" || !customImage) {
            symbol.style.fill = color;
            symbol.style.stroke = color;
        }

        symbol.style.pointerEvents = "none";

        // Leave phylotree's original circles responsible for interactions
        symbol.style.pointerEvents = "none";

        return symbol;
    };

    // Find all internal and external node groups
    svgNode.querySelectorAll(".internal-node, .node").forEach(nodeGroup => {

        const originalCircle = nodeGroup.querySelector("circle");

        const isInternal = nodeGroup.classList.contains("internal-node");

        // Check whether nodes should be displayed
        const showNode = isInternal
            ? options.showInternalNodes
            : options.showExternalNodes;

        if (!showNode) {
            if (originalCircle) {
                originalCircle.style.display = "none";
            }
            return;
        }

        // Get settings for the appropriate node type
        const shape = isInternal
            ? options.internalNodeShape
            : options.externalNodeShape;

        const nodeSize = isInternal
            ? options.internalNodeSize
            : options.externalNodeSize;

        const color = isInternal
            ? options.internalNodeColor
            : options.externalNodeColor;

        // Select the appropriate background version
        const customImage = isInternal
            ? (
                options.internalNodeWhiteBackground
                    ? options.internalNodeImageWhite
                    : options.internalNodeImage
            )
            : (
                options.externalNodeWhiteBackground
                    ? options.externalNodeImageWhite
                    : options.externalNodeImage
            );

        // Scale nodes for radial trees
        const size = Math.max(1, Number(nodeSize || 3) * tipScale);

        // Use original circle coordinates when available
        // Otherwise use the node group's origin
        const cx = originalCircle
            ? Number(originalCircle.getAttribute("cx") || 0)
            : 0;

        const cy = originalCircle
            ? Number(originalCircle.getAttribute("cy") || 0)
            : 0;

        // Create the selected symbol
        const symbol = createSymbol(
            shape,
            size,
            color,
            cx,
            cy,
            customImage
        );

        if (originalCircle) {

            // Preserve the original circle's transform
            const transform = originalCircle.getAttribute("transform");

            if (transform) {
                symbol.setAttribute("transform", transform);
            }

            originalCircle.parentNode.insertBefore(symbol, originalCircle);

            originalCircle.style.opacity = "0";
            originalCircle.setAttribute("r", Math.max(3, size));

        } else {

            nodeGroup.insertBefore(symbol, nodeGroup.firstChild);
        }
    });
}
