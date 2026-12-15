//Defines the dimensions used to construct the circular tree and gene-carriage rings.
//The tree occupies the central circle, while genome labels and gene rings extend outwards.
const TREE_RADIUS = 215;
const LABEL_SPACE = 165;
const RING_WIDTH = 13;
const RING_GAP = 2;
const OUTER_PADDING = 35;

//Defines the default colour for genes without a qualifying BLAST match.
const DEFAULT_ABSENT_COLOUR = "#777777";

//Defines the minimum and maximum allowed zoom levels.
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;

//Defines the zoom multiplier used by the zoom buttons.
const ZOOM_STEP = 1.2;

//Defines the horizontal tree and heatmap dimensions.
const HORIZONTAL_TREE_WIDTH = 340;
const HORIZONTAL_ROW_HEIGHT = 22;
const HORIZONTAL_CELL_WIDTH = 14;
const HORIZONTAL_CELL_GAP = 2;
const HORIZONTAL_PADDING = 35;

//Calculates cumulative Newick branch lengths from the root to every node.
const calculateBranchLengthInfo = root => {

    //Stores each node's cumulative distance from the root.
    const distances = new Map([[root, 0]]);

    let valid = true;
    let hasPositiveLength = false;

    //Processes nodes in parent-before-child order.
    root.descendants().forEach(node => {

        //Excludes the root because it has no incoming branch.
        if (!node.parent) {
            return;
        }

        //Retrieves the branch length parsed from the Newick file.
        const rawLength = node.data?.attribute;

        //Rejects missing branch lengths instead of inventing distances.
        if (
            rawLength === undefined ||
            rawLength === null ||
            String(rawLength).trim() === ""
        ) {
            valid = false;
            return;
        }

        const branchLength = Number(rawLength);

        //Rejects invalid or negative evolutionary distances.
        if (
            !Number.isFinite(branchLength) ||
            branchLength < 0
        ) {
            valid = false;
            return;
        }

        if (branchLength > 0) {
            hasPositiveLength = true;
        }

        //Adds this branch length to its parent's cumulative distance.
        const parentDistance = distances.get(node.parent);

        if (parentDistance === undefined) {
            valid = false;
            return;
        }

        distances.set(
            node,
            parentDistance + branchLength
        );
    });

    //Finds the longest cumulative root-to-tip distance.
    const maxDistance = root.leaves().reduce(
        (maximum, tip) =>
            Math.max(maximum, distances.get(tip) ?? 0),
        0
    );

    //Enables scaling only when the Newick distances are usable.
    const available =
        valid &&
        hasPositiveLength &&
        maxDistance > 0;

    return {
        distances,
        maxDistance,
        available
    };
};

//Calculates rectangular tree and heatmap positions for either horizontal layout.
const buildHorizontalGeometry = ({
    model,
    visibleGenes,
    genomeRenames,
    fontSize,
    layout
}) => {

    if (!model) {
        return null;
    }

    const isRTL = layout === "right-to-left";

    const tips = model.tips;
    const nodes = model.nodes;

    //Calculates sufficient horizontal space for the current genome names.
    const longestNameLength = Math.max(
        0,
        ...tips.map(tip => {

            const genomeId =
                tip.data.originalName || tip.data.name;

            const displayName =
                genomeRenames[genomeId] ?? genomeId;

            return displayName.length;
        })
    );

    const labelWidth = Math.max(
        155,
        longestNameLength * Number(fontSize) * 0.62 + 25
    );

    //Reserves vertical space for rotated gene-column headings.
    const longestGeneLength = Math.max(
        0,
        ...visibleGenes.map(({ gene }) =>
            getLabel(gene).length
        )
    );

    const headerHeight = Math.max(
        45,
        longestGeneLength * 7 + 15
    );

    const columnStep =
        HORIZONTAL_CELL_WIDTH + HORIZONTAL_CELL_GAP;

    const heatmapWidth =
        visibleGenes.length * columnStep;

    const width =
        2 * HORIZONTAL_PADDING +
        HORIZONTAL_TREE_WIDTH +
        labelWidth +
        heatmapWidth;

    const rowsStart =
        HORIZONTAL_PADDING + headerHeight;

    //Reserves additional space beneath scaled trees for the phylogenetic scale bar.
    const height =
        rowsStart +
        tips.length * HORIZONTAL_ROW_HEIGHT +
        HORIZONTAL_PADDING +
        (model.scalingActive ? 18 : 0);

    //Places the heatmap on the opposite side of the tree root.
    const heatmapX = isRTL
        ? HORIZONTAL_PADDING
        : HORIZONTAL_PADDING +
          HORIZONTAL_TREE_WIDTH +
          labelWidth;

    //Defines the positions of the root and aligned terminal tips.
    const rootX = isRTL
        ? width - HORIZONTAL_PADDING
        : HORIZONTAL_PADDING;

    const tipX = isRTL
        ? rootX - HORIZONTAL_TREE_WIDTH
        : rootX + HORIZONTAL_TREE_WIDTH;

    //Calculates the maximum topological depth for unscaled trees.
    const maxDepth = Math.max(
        1,
        ...tips.map(tip => tip.depth)
    );

    //Stores the horizontal position of every phylogenetic node.
    const positions = new Map();

    //Determines which direction branches extend from the root.
    const direction = isRTL ? -1 : 1;

    //Calculates a node's horizontal position using the selected scaling mode.
    const getNodeX = node => {

        //Uses cumulative Newick distance when branch scaling is enabled.
        const fraction = model.scalingActive
            ? (
                model.branchDistances.get(node) /
                model.maxBranchDistance
            )
            : node.depth / maxDepth;

        return (
            rootX +
            direction *
            fraction *
            HORIZONTAL_TREE_WIDTH
        );
    };

    //Positions terminal genomes in their original tree order.
    tips.forEach((tip, index) => {

        //Keeps the original aligned positions in unscaled mode.
        //Uses the evolutionary distance for scaled terminal branches.
        const x = model.scalingActive
            ? getNodeX(tip)
            : tipX;

        positions.set(tip, {
            x,
            y:
                rowsStart +
                index * HORIZONTAL_ROW_HEIGHT +
                HORIZONTAL_ROW_HEIGHT / 2
        });
    });

    //Positions internal nodes after their descendants have been positioned.
    [...nodes]
        .sort((a, b) => b.depth - a.depth)
        .forEach(node => {

            if (!node.children?.length) {
                return;
            }

            const first = positions.get(node.children[0]);

            const last = positions.get(
                node.children[node.children.length - 1]
            );

            if (!first || !last) {
                return;
            }

            //Positions internal nodes using their cumulative branch distance.
            positions.set(node, {
                x: getNodeX(node),
                y: (first.y + last.y) / 2
            });
    });

    return {
        width,
        height,
        positions,
        heatmapX,
        rowsStart,
        columnStep,
        tipX,
        labelWidth,
        isRTL
    };
};

//Retrieves the original identifier from a genome or gene.
const getId = item =>
    typeof item === "string" ? item : item?.id;


//Retrieves the display label associated with a genome or gene.
const getLabel = item =>
    typeof item === "string"
        ? item
        : item?.label || item?.id || "";


//Generates the default colour assigned to a particular gene.
const getDefaultGeneColour = index => {

    //Calculates the hue using the golden-ratio increment.
    //This distributes consecutive colours around the colour wheel.
    const h = (index * 0.61803398875) % 1;

    //Defines the saturation and brightness of the generated colours.
    const s = 0.65;
    const v = 0.85;

    //Determines which of the six HSV colour sectors contains the hue.
    const i = Math.floor(h * 6);

    //Calculates the fractional position within that colour sector.
    const f = h * 6 - i;

    //Calculates intermediate RGB values needed for HSV conversion.
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    //Defines the possible RGB arrangements for the six hue sectors.
    const combinations = [
        [v, t, p],
        [q, v, p],
        [p, v, t],
        [p, q, v],
        [t, p, v],
        [v, p, q]
    ];

    //Converts the selected RGB components to standard 0–255 values.
    const rgb = combinations[i % 6]
        .map(value => Math.round(value * 255));

    //Converts the RGB values into hexadecimal notation for SVG rendering.
    return "#" + rgb
        .map(value => value.toString(16).padStart(2, "0"))
        .join("");
};


//Converts a radius and angle into Cartesian coordinates.
const polarPoint = (radius, angle) => ({
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle)
});

//Selects a readable scale distance using increments of 1, 2 or 5.
const getNiceScaleDistance = maxDistance => {

    //Targets approximately one-quarter of the available tree width.
    const target = maxDistance * 0.25;

    //Finds the order of magnitude of the target distance.
    const magnitude = Math.pow(
        10,
        Math.floor(Math.log10(target))
    );

    const ratio = target / magnitude;

    //Selects the largest suitable standard increment.
    const multiplier =
        ratio >= 5 ? 5 :
        ratio >= 2 ? 2 : 1;

    return multiplier * magnitude;
};

//Calculates the rotation needed to orient a node symbol radially.
const getRadialNodeRotation = angle => {
    return angle * 180 / Math.PI + 90;
};

//Creates the SVG path for an individual gene-carriage ring segment.
const ringSegmentPath = (
    innerRadius,
    outerRadius,
    startAngle,
    endAngle
) => {

    //Handles segments that span an entire circle.
    if (endAngle - startAngle >= 2 * Math.PI - 1e-8) {

        //Calculates the angle halfway around the circle.
        const middleAngle = startAngle + Math.PI;

        //Calculates the outer edge coordinates.
        const outerStart = polarPoint(outerRadius, startAngle);
        const outerMiddle = polarPoint(outerRadius, middleAngle);

        //Calculates the inner edge coordinates.
        const innerStart = polarPoint(innerRadius, startAngle);
        const innerMiddle = polarPoint(innerRadius, middleAngle);

        //Creates a closed annular path using two outer and two inner arcs.
        return [
            `M ${outerStart.x} ${outerStart.y}`,
            `A ${outerRadius} ${outerRadius} 0 0 1 ${outerMiddle.x} ${outerMiddle.y}`,
            `A ${outerRadius} ${outerRadius} 0 0 1 ${outerStart.x} ${outerStart.y}`,
            `L ${innerStart.x} ${innerStart.y}`,
            `A ${innerRadius} ${innerRadius} 0 0 0 ${innerMiddle.x} ${innerMiddle.y}`,
            `A ${innerRadius} ${innerRadius} 0 0 0 ${innerStart.x} ${innerStart.y}`,
            "Z"
        ].join(" ");
    }

    //Calculates the start and end coordinates along the outer edge.
    const outerStart = polarPoint(outerRadius, startAngle);
    const outerEnd = polarPoint(outerRadius, endAngle);

    //Calculates the start and end coordinates along the inner edge.
    const innerStart = polarPoint(innerRadius, startAngle);
    const innerEnd = polarPoint(innerRadius, endAngle);

    //Determines whether SVG should draw the larger or smaller circular arc.
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

    //Creates a closed ring segment using two circular arcs and two radial edges.
    return [
        `M ${innerStart.x} ${innerStart.y}`,
        `L ${outerStart.x} ${outerStart.y}`,
        `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
        `L ${innerEnd.x} ${innerEnd.y}`,
        `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
        "Z"
    ].join(" ");
};


//Creates the curved portion of a phylogenetic branch.
const branchArcPath = (radius, startAngle, endAngle) => {

    //Skips arcs at the centre of the tree or arcs with negligible length.
    if (radius <= 0 || endAngle - startAngle < 1e-8) {
        return "";
    }

    //Calculates the endpoints of the branch arc.
    const start = polarPoint(radius, startAngle);
    const end = polarPoint(radius, endAngle);

    //Determines whether the arc spans more than 180 degrees.
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

    //Creates an SVG arc following the circular tree's angular direction.
    return [
        `M ${start.x} ${start.y}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`
    ].join(" ");
};

export {
    TREE_RADIUS, LABEL_SPACE, RING_WIDTH, RING_GAP, OUTER_PADDING,
    DEFAULT_ABSENT_COLOUR, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP,
    HORIZONTAL_TREE_WIDTH, HORIZONTAL_ROW_HEIGHT,
    HORIZONTAL_CELL_WIDTH, HORIZONTAL_CELL_GAP, HORIZONTAL_PADDING,
    calculateBranchLengthInfo, buildHorizontalGeometry,
    getId, getLabel, getDefaultGeneColour,
    polarPoint, getNiceScaleDistance, getRadialNodeRotation,
    ringSegmentPath, branchArcPath
};
