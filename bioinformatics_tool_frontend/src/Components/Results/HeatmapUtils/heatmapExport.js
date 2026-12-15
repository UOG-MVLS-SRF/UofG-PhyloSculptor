const SVG_NS = "http://www.w3.org/2000/svg";

const getId = item =>
    typeof item === "string" ? item : item.id;

const getLabel = item =>
    typeof item === "string"
        ? item
        : item.label || item.id || "";

const escapeXml = value =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadCarriageFigure = async ({
    data,
    genomeRows,
    geneColumns,
    genomeRenames,
    absentColour,
    getCurrentGeneColour,
    format
}) => {

    //Measure text to avoid clipping long genome/gene labels.
    const measureCanvas = document.createElement("canvas");
    const measureContext = measureCanvas.getContext("2d");

    measureContext.font = "12px Arial";

    const measure = value =>
        measureContext.measureText(String(value)).width;

    const cellSize = 30;
    const margin = 20;
    const top = 55;
    const gap = 18;

    //Allow enough space for the longest displayed genome name.
    const genomeWidth = Math.max(
        220,
        Math.ceil(
            Math.max(
                0,
                ...genomeRows.map(({ genome }) =>
                    measure(
                        genomeRenames[getId(genome)] ??
                        getLabel(genome)
                    )
                )
            ) + 24
        )
    );

    //Allow enough height for vertically rotated gene names.
    const headerHeight = Math.max(
        165,
        Math.ceil(
            Math.max(
                0,
                ...geneColumns.map(({ gene }) =>
                    measure(getLabel(gene))
                )
            ) + 22
        )
    );

    const matrixWidth =
        genomeWidth + geneColumns.length * cellSize;

    const matrixHeight =
        headerHeight + genomeRows.length * cellSize;

    const matrixX = margin;
    const matrixY = top;

    //Position the key directly below the heatmap.
    const legendX = matrixX;
    const legendY = matrixY + matrixHeight + gap;

    //The key is exactly as wide as the heatmap.
    const legendWidth = matrixWidth;

    //Build entries for all genes and the absence colour.
    const legendEntries = [
        ...geneColumns.map(({ gene, index }) => ({
            label: getLabel(gene),
            colour: getCurrentGeneColour(gene, index)
        })),
        {
            label: "No qualifying BLAST match",
            colour: absentColour
        }
    ];
    
    //Legend layout settings.
    const legendPadding = 15;
    const legendColumnGap = 16;
    const legendRowGap = 8;
    const legendSwatchSize = 20;
    const legendTextGap = 10;
    const legendLineHeight = 15;

    const legendInnerWidth = legendWidth - 2 * legendPadding;

    //Determine how many columns can fit.
    //Maximum of four columns, fewer for narrow heatmaps.
    const legendColumnCount = Math.max(
        1,
        Math.min(
            4,
            Math.floor(
                (legendInnerWidth + legendColumnGap) /
                (160 + legendColumnGap)
            )
        )
    );

    const legendColumnWidth =
        (
            legendInnerWidth -
            (legendColumnCount - 1) * legendColumnGap
        ) / legendColumnCount;

    const legendTextWidth =
        legendColumnWidth - legendSwatchSize - legendTextGap;

    //Wrap labels that are too long for their column.
    const wrapLegendLabel = value => {

        const lines = [];
        let current = "";

        for (const word of String(value).split(/\s+/)) {

            const candidate = current
                ? `${current} ${word}`
                : word;

            if (measure(candidate) <= legendTextWidth) {
                current = candidate;
                continue;
            }

            if (current) {
                lines.push(current);
                current = "";
            }

            //Break unusually long gene identifiers.
            for (const character of word) {

                if (
                    current &&
                    measure(current + character) > legendTextWidth
                ) {
                    lines.push(current);
                    current = "";
                }

                current += character;
            }
        }

        if (current) {
            lines.push(current);
        }

        return lines.length ? lines : [""];
    };

    //Calculate the position of each legend entry.
    const legendPositions = [];

    let legendCursorY = 72;

    for (
        let start = 0;
        start < legendEntries.length;
        start += legendColumnCount
    ) {

        const row = legendEntries
            .slice(start, start + legendColumnCount)
            .map((entry, column) => ({
                ...entry,
                x:
                    legendPadding +
                    column * (legendColumnWidth + legendColumnGap),
                y: legendCursorY,
                lines: wrapLegendLabel(entry.label)
            }));

        legendPositions.push(...row);

        //Allow taller rows when labels wrap.
        const rowHeight = Math.max(
            legendSwatchSize,
            ...row.map(entry =>
                entry.lines.length * legendLineHeight
            )
        );

        legendCursorY += rowHeight + legendRowGap;
    }

    //Total legend height depends on the number of rows.
    const legendHeight =
        legendCursorY - legendRowGap + legendPadding;

    //Export width now depends only on the heatmap.
    const width = margin * 2 + matrixWidth;

    //Export height includes the heatmap and horizontal key.
    const height = legendY + legendHeight + margin;

    const parts = [];

    const add = value => parts.push(value);

    add(`
        <svg xmlns="${SVG_NS}"
             width="${width}"
             height="${height}"
             viewBox="0 0 ${width} ${height}">
    `);

    //White background and consistent font.
    add(`
        <rect width="${width}" height="${height}" fill="#ffffff"/>
        <g font-family="Arial, Helvetica, sans-serif">
    `);

    add(`
        <text x="${margin}" y="30"
              font-size="18"
              font-weight="600"
              fill="#222222">
            Gene-carriage heatmap
        </text>
    `);

    //HEATMAP HEADER
    add(`
        <rect
            x="${matrixX}"
            y="${matrixY}"
            width="${matrixWidth}"
            height="${headerHeight}"
            fill="#f1f3f5"
            stroke="#cccccc"
        />
    `);

    add(`
        <text
            x="${matrixX + 10}"
            y="${matrixY + 24}"
            font-size="12"
            font-weight="600"
            fill="#222222">
            Genome / Gene
        </text>
    `);

    geneColumns.forEach(({ gene }, column) => {

        const x =
            matrixX +
            genomeWidth +
            (column + 0.5) * cellSize;

        const y = matrixY + headerHeight - 9;

        add(`
            <text
                transform="translate(${x},${y}) rotate(-90)"
                font-size="12"
                text-anchor="start"
                fill="#222222">
                ${escapeXml(getLabel(gene))}
            </text>
        `);
    });

    //HEATMAP ROWS
    genomeRows.forEach(({ genome, index: genomeIndex }, row) => {

        const y = matrixY + headerHeight + row * cellSize;

        const genomeName =
            genomeRenames[getId(genome)] ??
            getLabel(genome);

        //Genome label background.
        add(`
            <rect
                x="${matrixX}"
                y="${y}"
                width="${genomeWidth}"
                height="${cellSize}"
                fill="#f8f9fa"
                stroke="#dddddd"
            />
        `);

        add(`
            <text
                x="${matrixX + 10}"
                y="${y + 20}"
                font-size="12"
                fill="#222222">
                ${escapeXml(genomeName)}
            </text>
        `);

        //Gene-carriage cells.
        geneColumns.forEach(({ gene, index: geneIndex }, column) => {

            const present =
                data.matrix[genomeIndex][geneIndex] === 1;

            const colour = present
                ? getCurrentGeneColour(gene, geneIndex)
                : absentColour;

            const x =
                matrixX + genomeWidth + column * cellSize;

            add(`
                <rect
                    x="${x}"
                    y="${y}"
                    width="${cellSize}"
                    height="${cellSize}"
                    fill="${colour}"
                    stroke="#ffffff"
                    stroke-width="1"
                />
            `);
        });
    });

    //HORIZONTAL GENE COLOUR KEY

    //Legend background.
    add(`
        <rect
            x="${legendX}"
            y="${legendY}"
            width="${legendWidth}"
            height="${legendHeight}"
            fill="#ffffff"
            stroke="#d5d5d5"
        />
    `);

    //Legend heading.
    add(`
        <text
            x="${legendX + 15}"
            y="${legendY + 27}"
            font-size="15"
            font-weight="600"
            fill="#222222">
            Gene colour key
        </text>

        <text
            x="${legendX + 15}"
            y="${legendY + 47}"
            font-size="11"
            fill="#666666">
            Coloured cells indicate detected genes
        </text>

        <line
            x1="${legendX + 15}"
            y1="${legendY + 58}"
            x2="${legendX + legendWidth - 15}"
            y2="${legendY + 58}"
            stroke="#dddddd"
        />
    `);

    //Draw all gene colours and the absence colour.
    legendPositions.forEach(entry => {

        const x = legendX + entry.x;
        const y = legendY + entry.y;

        //Colour swatch.
        add(`
            <rect
                x="${x}"
                y="${y}"
                width="${legendSwatchSize}"
                height="${legendSwatchSize}"
                fill="${entry.colour}"
                stroke="#888888"
                stroke-width="0.7"
            />
        `);

        //Text label.
        const textX =
            x + legendSwatchSize + legendTextGap;

        entry.lines.forEach((line, index) => {

            add(`
                <text
                    x="${textX}"
                    y="${y + 14 + index * legendLineHeight}"
                    font-size="12"
                    fill="#222222">
                    ${escapeXml(line)}
                </text>
            `);

        });

    });

    add("</g></svg>");

    const svg = parts.join("");

    const svgBlob = new Blob(
        [svg],
        { type: "image/svg+xml;charset=utf-8" }
    );

    //SVG EXPORT
    if (format === "svg") {
        downloadBlob(svgBlob, "gene_carriage_heatmap.svg");
        return;
    }

     //HIGH-RESOLUTION PNG EXPORT
    if (format === "png") {

        const url = URL.createObjectURL(svgBlob);

        try {
            const image = new Image();

            await new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = reject;
                image.src = url;
            });

            const scale = 3;

            const canvas = document.createElement("canvas");

            canvas.width = width * scale;
            canvas.height = height * scale;

            const context = canvas.getContext("2d");

            if (!context) {
                throw new Error("Could not create export canvas.");
            }

            context.scale(scale, scale);
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, width, height);

            context.drawImage(image, 0, 0, width, height);

            const pngBlob = await new Promise(resolve => {
                canvas.toBlob(resolve, "image/png");
            });

            if (!pngBlob) {
                throw new Error("Could not generate PNG.");
            }

            downloadBlob(pngBlob, "gene_carriage_heatmap.png");

        } finally {
            URL.revokeObjectURL(url);
        }

        return;
    }

    throw new Error(`Unsupported export format: ${format}`);
};