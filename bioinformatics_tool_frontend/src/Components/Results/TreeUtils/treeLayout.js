// Handles SVG layout transformations

export const applyRTLMirroring = (svgNode, treeWidth) => {

    const svgNS = "http://www.w3.org/2000/svg";

    const treeGroup = svgNode.querySelector(".phylotree-container");
    const scaleBar = svgNode.querySelector(".tree-scale-bar");

    let mirrorGroup = null;

    // Mirror the tree
    if (treeGroup) {

        const parent = treeGroup.parentNode;

        mirrorGroup = document.createElementNS(svgNS, "g");

        mirrorGroup.setAttribute("class", "rtl-mirror");

        parent.insertBefore(mirrorGroup, treeGroup);
        mirrorGroup.appendChild(treeGroup);

        // Reverse the label mirroring so text remains readable
        treeGroup.querySelectorAll(".phylotree-node-text").forEach(label => {

            const originalTransform = label.getAttribute("transform") || "";

            label.setAttribute(
                "transform",
                `${originalTransform} scale(-1,1)`
            );

            label.setAttribute("text-anchor", "end");
            label.setAttribute("dx", "-4.62");
        });
    }

    // Mirror the scale bar
    if (scaleBar) {

        const parent = scaleBar.parentNode;

        const scaleMirrorGroup = document.createElementNS(svgNS, "g");

        scaleMirrorGroup.setAttribute("class", "rtl-scale-mirror");

        scaleMirrorGroup.setAttribute(
            "transform",
            `translate(${treeWidth},0) scale(-1,1)`
        );

        parent.insertBefore(scaleMirrorGroup, scaleBar);
        scaleMirrorGroup.appendChild(scaleBar);

        scaleBar.querySelectorAll("text").forEach(label => {

            const originalTransform = label.getAttribute("transform") || "";

            label.setAttribute(
                "transform",
                `${originalTransform} scale(-1,1)`
            );
        });
    }

    // Return the groups needed by the navigation utility
    return {
        treeGroup,
        mirrorGroup
    };
};

// Applies the initial scaling to radial trees
export const applyRadialScale = svgNode => {

    const treeGroup = svgNode.querySelector(".phylotree-container");

    if (treeGroup) {
        const originalTransform = treeGroup.getAttribute("transform") || "";
        const initialZoom = 1.2;

        treeGroup.setAttribute(
            "transform",
            `${originalTransform} scale(${initialZoom})`
        );
    }
};


// Centres and scales the radial tree within the SVG
export const centreRadialTree = (svgNode, treeWidth, treeHeight) => {

    const treeGroup = svgNode.querySelector(".phylotree-container");

    if (treeGroup) {
        const parent = treeGroup.parentNode;

        const zoomGroup = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "g"
        );

        const initialZoom = 1.1;

        zoomGroup.setAttribute("class", "radial-initial-zoom");

        parent.insertBefore(zoomGroup, treeGroup);
        zoomGroup.appendChild(treeGroup);

        const bounds = zoomGroup.getBBox();

        const centreX = treeWidth / 2;
        const centreY = treeHeight / 2;

        const boundsCentreX = bounds.x + (bounds.width / 2);
        const boundsCentreY = bounds.y + (bounds.height / 2);

        const translateX = centreX - (boundsCentreX * initialZoom);
        const translateY = centreY - (boundsCentreY * initialZoom);

        zoomGroup.setAttribute(
            "transform",
            `translate(${translateX},${translateY}) scale(${initialZoom})`
        );
    }
};

// Calculates the drawing dimensions for the selected tree layout
export const calculateTreeDimensions = (
    container,
    { isCircular, width, height }
) => {

    // Get the available width of the tree container
    const availableWidth =
        container.getBoundingClientRect().width ||
        container.parentElement.clientWidth ||
        700;

    let treeWidth;
    let treeHeight;

    // Radial trees require a square drawing area
    if (isCircular) {

        if (width !== null && height !== null) {

            treeWidth = Math.min(
                Number(width),
                Number(height)
            );

        } else if (width !== null) {

            treeWidth = Number(width);

        } else if (height !== null) {

            treeWidth = Number(height);

        } else {

            treeWidth = availableWidth;
        }

        treeWidth = Math.max(200, treeWidth);
        treeHeight = treeWidth;

    } else {

        // Rectangular and RTL trees can have different dimensions
        treeWidth = width === null
            ? availableWidth
            : Math.max(200, Number(width));

        treeHeight = height === null
            ? 700
            : Math.max(200, Number(height));
    }

    return {
        treeWidth,
        treeHeight
    };
};


// Calculates scaling values for labels, nodes and highlights
export const calculateTreeSizing = ({
    tipCount,
    isCircular,
    fontSize
}) => {

    // Reduce symbol and font sizes for large radial trees
    const tipScale = isCircular
        ? Math.min(1, Math.sqrt(6 / Math.max(tipCount, 6)))
        : 1;

    // Calculate the rendered label font size
    const displayFontSize = Math.max(
        5,
        Number(fontSize) * tipScale
    );

    // Calculate branch highlighting widths
    const highlightBranchWidth = isCircular
        ? Math.max(1.5, 3 * tipScale)
        : 3;

    // Calculate tracer highlighting widths
    const highlightTracerWidth = isCircular
        ? Math.max(1, 2 * tipScale)
        : 2;

    return {
        tipScale,
        displayFontSize,
        highlightBranchWidth,
        highlightTracerWidth
    };
};