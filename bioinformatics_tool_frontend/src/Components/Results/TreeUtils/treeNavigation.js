// Handles zooming, dragging and positioning of right-to-left trees
export const attachRTLNavigation = (
    svgNode,
    mirrorGroup,
    treeGroup,
    treeWidth,
    initialZoom,
    onZoomChange
) => {

    let scale = initialZoom;
    let translateX = 0;
    let translateY = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const width = treeWidth;
    const padding = 30;

    const treeBounds = treeGroup.getBBox();
    const availableWidth = width - (padding * 2);

    // Ensure the tree initially fits within the available width
    if (treeBounds.width > availableWidth) {
        scale = availableWidth / treeBounds.width;
    }

    // Updates the mirrored tree's position and scale
    const updateTransform = () => {

        const rightEdge = width - padding;
        const initialX = rightEdge + (treeBounds.x * scale);

        mirrorGroup.setAttribute(
            "transform",
            `translate(${initialX + translateX},${translateY}) scale(${-scale},${scale})`
        );
    };

    // Allows the zoom slider to update RTL zoom
    const applyRTLZoom = newScale => {

        scale = Math.max(
            0.25,
            Math.min(Number(newScale), 5)
        );

        updateTransform();
    };

    // Mouse wheel zooming
    svgNode.addEventListener("wheel", e => {

        e.preventDefault();

        const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;

        scale *= zoomFactor;
        scale = Math.max(0.25, Math.min(scale, 5));

        // Notify TreeViewer so its zoom slider updates
        onZoomChange(scale);

        updateTransform();

    }, { passive: false });

    // Start dragging
    svgNode.addEventListener("pointerdown", e => {

        dragging = true;

        lastX = e.clientX;
        lastY = e.clientY;

        svgNode.setPointerCapture(e.pointerId);
    });

    // Move the tree while dragging
    svgNode.addEventListener("pointermove", e => {

        if (!dragging) {
            return;
        }

        translateX += e.clientX - lastX;
        translateY += e.clientY - lastY;

        lastX = e.clientX;
        lastY = e.clientY;

        updateTransform();
    });

    // Stop dragging
    svgNode.addEventListener("pointerup", e => {

        dragging = false;

        if (svgNode.hasPointerCapture(e.pointerId)) {
            svgNode.releasePointerCapture(e.pointerId);
        }
    });

    svgNode.addEventListener("pointercancel", () => {
        dragging = false;
    });

    // Apply the initial position
    updateTransform();

    // Return the zoom function to TreeViewer
    return applyRTLZoom;
};

// Synchronises phylotree zoom events with the React zoom state
export const attachNonRTLZoomBehavior = (renderer, onZoomChange) => {

    renderer.zoomBehavior.on("zoom.slider", event => {

        const zoomLevel = Math.max(
            0.25,
            Math.min(event.transform.k, 5)
        );

        onZoomChange(zoomLevel);
    });
};


// Handles mouse-wheel zooming for non-RTL trees
export const attachNonRTLWheelZoom = (svgNode, onWheelZoom) => {

    svgNode.addEventListener("wheel", () => {

        requestAnimationFrame(() => {

            if (!svgNode.__zoom) {
                return;
            }

            const zoomLevel = Math.max(
                0.25,
                Math.min(svgNode.__zoom.k, 5)
            );

            // Keep the visible zoom slider synchronised
            const zoomSlider = document.querySelector(".tree-zoom-slider");

            if (zoomSlider) {
                zoomSlider.value = zoomLevel;
            }

            // Notify TreeViewer to update its zoom state
            onWheelZoom(zoomLevel);
        });
    });
};
