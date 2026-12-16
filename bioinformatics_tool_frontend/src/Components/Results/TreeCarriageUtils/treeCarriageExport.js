const SVG_NS = "http://www.w3.org/2000/svg";

//Creates an SVG element with the supplied attributes.
const makeSvg = (tag, attributes = {}) => {
    const element = document.createElementNS(SVG_NS, tag);

    Object.entries(attributes).forEach(([name, value]) => {
        element.setAttribute(name, String(value));
    });

    return element;
};

//Copies visible SVG styling so exported files do not depend on site CSS.
const copySvgStyles = (original, copy) => {

    const properties = [
        "fill",
        "fill-opacity",
        "stroke",
        "stroke-opacity",
        "stroke-width",
        "stroke-linecap",
        "stroke-linejoin",
        "opacity",
        "font-family",
        "font-size",
        "font-weight",
        "font-style",
        "letter-spacing",
        "paint-order",
        "display",
        "visibility",
        "vector-effect"
    ];

    const originals = [
        original,
        ...original.querySelectorAll("*")
    ];

    const copies = [
        copy,
        ...copy.querySelectorAll("*")
    ];

    originals.forEach((element, index) => {

        const computed = window.getComputedStyle(element);

        properties.forEach(property => {

            const value = computed.getPropertyValue(property);

            if (value) {
                copies[index].style.setProperty(property, value);
            }
        });
    });
};

//Wraps long legend labels without truncating gene identifiers.
const wrapLegendLabel = (label, maxWidth, context) => {

    const lines = [];
    let current = "";

    for (const character of String(label).replace(/\s+/g, " ")) {

        const next = current + character;

        if (
            current &&
            context.measureText(next).width > maxWidth
        ) {
            lines.push(current.trimEnd());
            current = character.trimStart();
        } else {
            current = next;
        }
    }

    if (current) {
        lines.push(current.trimEnd());
    }

    return lines.length ? lines : [""];
};

//Starts a browser download and releases the temporary object URL.
const downloadBlob = (blob, filename) => {

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 5000);
};

//Exports the complete unzoomed tree and carriage rings with a key beneath.
export const exportTreeCarriage = async ({
    svgNode,
    sceneNode,
    legendItems,
    downloadFormat = "png",
    includeBackground = true,
    pngScale = 3
}) => {

    if (!svgNode || !sceneNode) {
        throw new Error(
            "The combined visualisation is not ready to export."
        );
    }

    const box = svgNode.viewBox.baseVal;

    const width = box.width;
    const plotHeight = box.height;

    if (!(width > 0 && plotHeight > 0)) {
        throw new Error(
            "The combined SVG has invalid dimensions."
        );
    }

    //Calculates a horizontal, multi-column gene key below the plot.
    const padding = 28;
    const gap = 14;

    const columns = Math.max(
        1,
        Math.min(
            4,
            Math.floor(
                (width - 2 * padding + gap) / (205 + gap)
            )
        )
    );

    const columnWidth =
        (
            width -
            2 * padding -
            (columns - 1) * gap
        ) / columns;

    const context = document
        .createElement("canvas")
        .getContext("2d");

    if (!context) {
        throw new Error(
            "Unable to measure gene-key labels."
        );
    }

    context.font = "12px Arial";

    const items = legendItems.map(item => ({
        ...item,
        lines: wrapLegendLabel(
            item.label,
            Math.max(40, columnWidth - 24),
            context
        )
    }));

    const rowCount = Math.ceil(
        items.length / columns
    );

    const rowHeights = Array.from(
        { length: rowCount },
        (_, row) => {

            const rowItems = items.slice(
                row * columns,
                (row + 1) * columns
            );

            return Math.max(
                24,
                ...rowItems.map(
                    item => item.lines.length * 16 + 8
                )
            );
        }
    );

    const legendStart = plotHeight + 52;

    const height =
        legendStart +
        rowHeights.reduce((a, b) => a + b, 0) +
        24;

    //Creates an independent SVG with no on-screen zoom or pan transform.
    const exportedSvg = makeSvg("svg", {
        xmlns: SVG_NS,
        width,
        height,
        viewBox: `0 0 ${width} ${height}`
    });

    if (includeBackground) {

        exportedSvg.appendChild(
            makeSvg("rect", {
                x: 0,
                y: 0,
                width,
                height,
                fill: "#ffffff"
            })
        );
    }

    //Positions the unzoomed circular plot within the exported SVG.
    const plotGroup = makeSvg("g", {
        transform: `translate(${-box.x} ${-box.y})`
    });

    //Copies the existing scene, including tree settings and carriage rings.
    const sceneCopy = sceneNode.cloneNode(true);

    copySvgStyles(sceneNode, sceneCopy);

    //Removes interactive zoom/pan without affecting the displayed visualisation.
    sceneCopy.removeAttribute("transform");

    plotGroup.appendChild(sceneCopy);

    exportedSvg.appendChild(plotGroup);

    //Creates a self-contained legend with the same width as the circular plot.
    const heading = makeSvg("text", {
        x: padding,
        y: plotHeight + 32,
        fill: "#222222",
        "font-family": "Arial, sans-serif",
        "font-size": 15,
        "font-weight": 700
    });

    heading.textContent = "Gene colour key";

    exportedSvg.appendChild(heading);

    let yOffset = 0;

    rowHeights.forEach((rowHeight, row) => {

        for (
            let column = 0;
            column < columns;
            column++
        ) {

            const item = items[
                row * columns + column
            ];

            if (!item) {
                continue;
            }

            const x =
                padding +
                column * (columnWidth + gap);

            const y = legendStart + yOffset;

            //Creates the coloured square for the current gene.
            exportedSvg.appendChild(
                makeSvg("rect", {
                    x,
                    y: y + 1,
                    width: 13,
                    height: 13,
                    rx: 2,
                    fill: item.colour,
                    stroke: "#888888",
                    "stroke-width": 0.5
                })
            );

            //Creates the gene label, allowing multiple lines when necessary.
            const label = makeSvg("text", {
                x: x + 21,
                y: y + 12,
                fill: "#222222",
                "font-family": "Arial, sans-serif",
                "font-size": 12
            });

            item.lines.forEach((line, lineIndex) => {

                const span = makeSvg("tspan", {
                    x: x + 21,
                    dy: lineIndex === 0 ? 0 : 16
                });

                span.textContent = line;

                label.appendChild(span);
            });

            exportedSvg.appendChild(label);
        }

        yOffset += rowHeight;
    });

    //Serialises the complete visualisation as an SVG file.
    const svgText = new XMLSerializer()
        .serializeToString(exportedSvg);

    const svgBlob = new Blob(
        [svgText],
        {
            type: "image/svg+xml;charset=utf-8"
        }
    );

    //Downloads SVG directly without rasterising the figure.
    if (downloadFormat === "svg") {

        downloadBlob(
            svgBlob,
            "phylosculptor_tree_carriage.svg"
        );

        return;
    }

    if (downloadFormat !== "png") {
        throw new Error("Unsupported export format.");
    }

    //Checks browser-safe canvas limits before allocating a PNG surface.
    const pixelWidth = Math.round(
        width * pngScale
    );

    const pixelHeight = Math.round(
        height * pngScale
    );

    if (
        pixelWidth > 16384 ||
        pixelHeight > 16384 ||
        pixelWidth * pixelHeight > 64000000
    ) {
        throw new Error(
            "PNG is too large at this resolution. " +
            "Choose a lower PNG resolution or use SVG."
        );
    }

    const svgUrl = URL.createObjectURL(svgBlob);

    try {

        //Rasterises the exported SVG at the requested PNG resolution.
        const image = await new Promise(
            (resolve, reject) => {

                const img = new Image();

                img.onload = () => {
                    resolve(img);
                };

                img.onerror = () => {
                    reject(
                        new Error(
                            "Could not render SVG for PNG export."
                        )
                    );
                };

                img.src = svgUrl;
            }
        );

        const canvas = document.createElement("canvas");

        canvas.width = pixelWidth;
        canvas.height = pixelHeight;

        const ctx = canvas.getContext("2d");

        if (!ctx) {
            throw new Error(
                "Could not create PNG canvas."
            );
        }

        ctx.drawImage(
            image,
            0,
            0,
            pixelWidth,
            pixelHeight
        );

        //Converts the rasterised canvas into a downloadable PNG file.
        const pngBlob = await new Promise(resolve => {

            canvas.toBlob(
                resolve,
                "image/png"
            );
        });

        if (!pngBlob) {
            throw new Error(
                "Could not encode PNG export."
            );
        }

        downloadBlob(
            pngBlob,
            "phylosculptor_tree_carriage.png"
        );

    } finally {

        //Releases the temporary SVG URL after PNG conversion.
        URL.revokeObjectURL(svgUrl);
    }
};