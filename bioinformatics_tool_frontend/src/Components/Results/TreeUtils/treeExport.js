// Exports the currently displayed tree as PNG or SVG
export const exportTree = (svg, { downloadFormat, includeBackground }) => {

    // Copy the currently displayed tree
    const clonedSvg = svg.cloneNode(true);

    // Preserve all styling, including colours and labels
    const copyStyles = (source, target) => {
        const computedStyle = window.getComputedStyle(source);

        for (let i = 0; i < computedStyle.length; i++) {
            const property = computedStyle[i];

            target.style.setProperty(
                property,
                computedStyle.getPropertyValue(property)
            );
        }

        for (let i = 0; i < source.children.length; i++) {
            copyStyles(source.children[i], target.children[i]);
        }
    };

    copyStyles(svg, clonedSvg);

    // Get the rendered tree dimensions
    const width = Number(svg.getAttribute("width")) ||
        svg.getBoundingClientRect().width;

    const height = Number(svg.getAttribute("height")) ||
        svg.getBoundingClientRect().height;

    if (!width || !height) {
        console.error("ERROR: Invalid tree dimensions");
        return;
    }

    clonedSvg.setAttribute("width", width);
    clonedSvg.setAttribute("height", height);
    clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    // Transparent background by default
    clonedSvg.style.backgroundColor = "transparent";

    // Add white background if requested
    if (includeBackground) {
        const background = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "rect"
        );

        background.setAttribute("x", 0);
        background.setAttribute("y", 0);
        background.setAttribute("width", width);
        background.setAttribute("height", height);
        background.setAttribute("fill", "#ffffff");

        // Insert behind all other SVG elements
        clonedSvg.insertBefore(background, clonedSvg.firstChild);
    }

    // Serialize the SVG
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(clonedSvg);

    const svgBlob = new Blob(
        [svgString],
        { type: "image/svg+xml;charset=utf-8" }
    );

    // Helper to trigger a file download
    const downloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = filename;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    // SVG download
    if (downloadFormat === "svg") {
        downloadBlob(svgBlob, "phylogenetic_tree.svg");
        return;
    }

    // PNG download
    const svgUrl = URL.createObjectURL(svgBlob);
    const image = new Image();

    image.onload = () => {
        const canvas = document.createElement("canvas");

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");

        if (!context) {
            console.error("ERROR: Could not create canvas context");
            URL.revokeObjectURL(svgUrl);
            return;
        }

        // Transparent unless SVG contains a white background
        context.drawImage(image, 0, 0, width, height);

        URL.revokeObjectURL(svgUrl);

        canvas.toBlob(pngBlob => {
            if (!pngBlob) {
                console.error("ERROR: Could not create PNG");
                return;
            }

            downloadBlob(pngBlob, "phylogenetic_tree.png");

        }, "image/png");
    };

    image.onerror = error => {
        console.error(
            "ERROR: Could not render tree for PNG download",
            error
        );

        URL.revokeObjectURL(svgUrl);
    };

    image.src = svgUrl;
};