import React from "react";
import {
    TREE_RADIUS, RING_WIDTH, RING_GAP, HORIZONTAL_ROW_HEIGHT,
    HORIZONTAL_CELL_WIDTH, getId, getLabel, polarPoint,
    getNiceScaleDistance, getRadialNodeRotation,
    ringSegmentPath, branchArcPath
} from "./treeCarriageGeometry";

//Renders a phylogenetic scale bar calibrated to Newick branch lengths.
const PhylogeneticScaleBar = ({
    maxDistance,
    treeSpan,
    x,
    y,
    direction = 1
}) => {

    //Prevents a scale bar from appearing without valid evolutionary distances.
    if (
        !Number.isFinite(maxDistance) ||
        maxDistance <= 0
    ) {
        return null;
    }

    //Chooses a readable evolutionary distance for the scale bar.
    const scaleDistance = getNiceScaleDistance(maxDistance);

    //Converts evolutionary distance into the corresponding SVG length.
    const scaleLength =
        (scaleDistance / maxDistance) * treeSpan;

    //Supports both left-to-right and right-to-left orientations.
    const endX = x + direction * scaleLength;

    //Positions the distance label centrally above the bar.
    const labelX = (x + endX) / 2;

    //Avoids excessively long floating-point labels.
    const label = Number(
        scaleDistance.toPrecision(3)
    ).toString();

    return (
        <g
            className="tree-carriage-scale-bar"
            role="img"
            aria-label={`Phylogenetic scale: ${label} Newick branch-length units`}
            pointerEvents="none"
        >

            <line
                x1={x}
                y1={y}
                x2={endX}
                y2={y}
                stroke="#333333"
                strokeWidth={1.5}
            />

            <line
                x1={x}
                y1={y - 5}
                x2={x}
                y2={y + 5}
                stroke="#333333"
                strokeWidth={1.5}
            />

            <line
                x1={endX}
                y1={y - 5}
                x2={endX}
                y2={y + 5}
                stroke="#333333"
                strokeWidth={1.5}
            />

            <text
                x={labelX}
                y={y - 10}
                textAnchor="middle"
                fontFamily="Arial, sans-serif"
                fontSize={12}
                fill="#333333"
            >
                {label}
            </text>

        </g>
    );
};

//Renders a tree node using its selected shape, size and colour.
const renderCombinedNodeSymbol = ({
    x,
    y,
    shape,
    size,
    colour,
    image
}) => {

    //Ensures the symbol radius is a valid positive number.
    const radius = Math.max(1, Number(size) || 3);

    //Renders an uploaded image when a custom symbol is selected.
    if (shape === "custom" && image) {

        return (
            <image
                href={image}
                x={x - radius}
                y={y - radius}
                width={radius * 2}
                height={radius * 2}
                preserveAspectRatio="xMidYMid meet"
            />
        );
    }

    //Renders a square centred on the node coordinates.
    if (shape === "square") {

        return (
            <rect
                x={x - radius}
                y={y - radius}
                width={radius * 2}
                height={radius * 2}
                style={{
                    fill: colour,
                    stroke: colour
                }}
            />
        );
    }

    //Renders an equilateral triangle centred on the node coordinates.
    if (shape === "triangle") {

        const points = [
            `${x},${y - radius}`,
            `${x - radius * 0.866},${y + radius * 0.5}`,
            `${x + radius * 0.866},${y + radius * 0.5}`
        ].join(" ");

        return (
            <polygon
                points={points}
                style={{
                    fill: colour,
                    stroke: colour
                }}
            />
        );
    }

    //Renders a diamond centred on the node coordinates.
    if (shape === "diamond") {

        const points = [
            `${x},${y - radius}`,
            `${x + radius},${y}`,
            `${x},${y + radius}`,
            `${x - radius},${y}`
        ].join(" ");

        return (
            <polygon
                points={points}
                style={{
                    fill: colour,
                    stroke: colour
                }}
            />
        );
    }

    //Renders a circle for the default shape.
    return (
        <circle
            cx={x}
            cy={y}
            r={radius}
            style={{
                fill: colour,
                stroke: colour
            }}
        />
    );
};

//Renders a rectangular phylogenetic tree and aligned gene-carriage heatmap.
const HorizontalTreeCarriageScene = ({
    model,
    geometry,
    data,
    visibleGenes,
    genomeRenames,
    treeSettings,
    selection,
    highlightLookup,
    absentColour,
    getGeneColour,
    selectGenome,
    selectCarriageCell
}) => {

    if (!model || !geometry) {
        return null;
    }

    const {
        positions,
        heatmapX,
        rowsStart,
        columnStep,
        tipX,
        isRTL
    } = geometry;

    //Connects original genome identifiers to their matrix rows.
    const rowByGenomeId = new Map(
        data.genomes.map((genome, index) => [
            String(getId(genome)),
            index
        ])
    );

    //Retrieves the stable original identifier of a tree tip.
    const getTipId = tip =>
        String(tip.data.originalName || tip.data.name);

    //Calculates the branch thickness, including persistent highlights.
    const branchWidth =
        Number(treeSettings.branchWidth) || 1.5;

    const getStrokeWidth = colour =>
        colour
            ? Math.max(2.5, branchWidth * 1.7)
            : branchWidth;

    return (
        <>
            <g
                className="tree-carriage-branches"
                fill="none"
                stroke={treeSettings.branchColor}
                strokeWidth={branchWidth}
            >
                {model.nodes
                    .filter(node => node.children?.length)
                    .flatMap((node, nodeIndex) => {

                        const parentPosition = positions.get(node);

                        const childPositions = node.children
                            .map(child => positions.get(child))
                            .filter(Boolean);

                        if (
                            !parentPosition ||
                            !childPositions.length
                        ) {
                            return [];
                        }

                        const first = childPositions[0];
                        const last =
                            childPositions[childPositions.length - 1];

                        //Retrieves the persistent highlight on the connecting branch.
                        const connectingColour =
                            highlightLookup.arcColours.get(node);

                        const elements = [
                            <line
                                key={`horizontal-connector-${nodeIndex}`}
                                x1={parentPosition.x}
                                y1={first.y}
                                x2={parentPosition.x}
                                y2={last.y}
                                stroke={
                                    connectingColour ??
                                    treeSettings.branchColor
                                }
                                strokeWidth={
                                    getStrokeWidth(connectingColour)
                                }
                            />
                        ];

                        //Draws a horizontal branch to each child node.
                        node.children.forEach((child, childIndex) => {

                            const childPosition = positions.get(child);

                            if (!childPosition) {
                                return;
                            }

                            const colour =
                                highlightLookup.branchColours.get(child);

                            elements.push(
                                <line
                                    key={`horizontal-branch-${nodeIndex}-${childIndex}`}
                                    x1={parentPosition.x}
                                    y1={childPosition.y}
                                    x2={childPosition.x}
                                    y2={childPosition.y}
                                    stroke={
                                        colour ??
                                        treeSettings.branchColor
                                    }
                                    strokeWidth={
                                        getStrokeWidth(colour)
                                    }
                                />
                            );
                        });

                        return elements;
                    })}
                
                {model.scalingActive && (
                    <g className="tree-carriage-tip-guides">

                        {model.tips.map(tip => {

                            //Retrieves the actual scaled tip position.
                            const point = positions.get(tip);

                            if (
                                !point ||
                                Math.abs(point.x - tipX) < 0.001
                            ) {
                                return null;
                            }

                            const genomeId = getTipId(tip);

                            //Connects the scaled terminal branch to its aligned label.
                            return (
                                <line
                                    key={`horizontal-tip-guide-${genomeId}`}
                                    className="tree-carriage-tip-guide"
                                    x1={point.x}
                                    y1={point.y}
                                    x2={tipX}
                                    y2={point.y}
                                />
                            );
                        })}

                    </g>
                )}
            </g>

            {treeSettings.showInternalNodes && (
                <g className="tree-carriage-internal-nodes">

                    {model.nodes
                        .filter(node => node.children?.length)
                        .map((node, index) => {

                            const point = positions.get(node);

                            if (!point) {
                                return null;
                            }

                            const image =
                                treeSettings.internalNodeWhiteBackground
                                    ? treeSettings.internalNodeImageWhite
                                    : treeSettings.internalNodeImage;

                            const colour =
                                highlightLookup.nodeColours.get(node) ??
                                treeSettings.internalNodeColor;

                            return (
                                <g
                                    key={`horizontal-internal-${index}`}
                                    transform={`rotate(${isRTL ? -90 : 90} ${point.x} ${point.y})`}
                                >
                                    {renderCombinedNodeSymbol({
                                        x: point.x,
                                        y: point.y,
                                        shape: treeSettings.internalNodeShape,
                                        size: treeSettings.internalNodeSize,
                                        colour,
                                        image
                                    })}
                                </g>
                            );
                        })}

                </g>
            )}

            <g className="tree-carriage-labels">

                {model.tips.map(tip => {

                    const genomeId = getTipId(tip);
                    const point = positions.get(tip);

                    if (!point) {
                        return null;
                    }

                    const displayName =
                        genomeRenames[genomeId] ?? genomeId;

                    const isSelected =
                        selection?.genomeId === genomeId;

                    const persistentColour =
                        highlightLookup.tipColours.get(genomeId);

                    const symbolImage =
                        treeSettings.externalNodeWhiteBackground
                            ? treeSettings.externalNodeImageWhite
                            : treeSettings.externalNodeImage;

                    const outlineRadius = Math.max(
                        9,
                        (Number(treeSettings.externalNodeSize) || 3) + 4
                    );

                    return (
                        <g
                            key={`horizontal-tip-${genomeId}`}
                            className={
                                `tree-carriage-tip ${
                                    isSelected
                                        ? "tree-carriage-tip-selected"
                                        : ""
                                }`
                            }
                            role="button"
                            tabIndex={0}
                            aria-label={`Select genome ${displayName}`}
                            onClick={() => selectGenome(genomeId)}
                            onKeyDown={event => {

                                if (
                                    event.key === "Enter" ||
                                    event.key === " "
                                ) {
                                    event.preventDefault();
                                    selectGenome(genomeId);
                                }
                            }}
                        >
                            <circle
                                className="tree-carriage-tip-hitbox"
                                cx={point.x}
                                cy={point.y}
                                r={8}
                            />

                            {treeSettings.showExternalNodes && (
                                <g
                                    className="tree-carriage-tip-marker"
                                    transform={`rotate(${isRTL ? -90 : 90} ${point.x} ${point.y})`}
                                >
                                    {renderCombinedNodeSymbol({
                                        x: point.x,
                                        y: point.y,
                                        shape: treeSettings.externalNodeShape,
                                        size: treeSettings.externalNodeSize,
                                        colour:
                                            persistentColour ??
                                            treeSettings.externalNodeColor,
                                        image: symbolImage
                                    })}
                                </g>
                            )}

                            {persistentColour && !isSelected && (
                                <circle
                                    className="tree-carriage-persistent-outline"
                                    cx={point.x}
                                    cy={point.y}
                                    r={outlineRadius}
                                    style={{
                                        stroke: persistentColour
                                    }}
                                />
                            )}

                            {isSelected && (
                                <circle
                                    className="tree-carriage-selected-outline"
                                    cx={point.x}
                                    cy={point.y}
                                    r={outlineRadius}
                                />
                            )}

                            {treeSettings.showLabels && (
                                <text
                                    x={tipX + (isRTL ? -12 : 12)}
                                    y={point.y}
                                    textAnchor={
                                        isRTL ? "end" : "start"
                                    }
                                    dominantBaseline="middle"
                                    fontSize={treeSettings.fontSize}
                                    fontWeight={
                                        treeSettings.boldLabels
                                            ? "700"
                                            : "normal"
                                    }
                                    fontStyle={
                                        treeSettings.italicLabels
                                            ? "italic"
                                            : "normal"
                                    }
                                    fill={
                                        persistentColour ??
                                        treeSettings.labelColor
                                    }
                                >
                                    {displayName}
                                </text>
                            )}

                            <title>{displayName}</title>
                        </g>
                    );
                })}

            </g>

            <g className="tree-carriage-column-headers">

                {visibleGenes.map(({ gene }, columnIndex) => {

                    const x =
                        heatmapX +
                        columnIndex * columnStep +
                        HORIZONTAL_CELL_WIDTH / 2;

                    const y = rowsStart - 8;

                    return (
                        <text
                            key={`horizontal-gene-label-${getId(gene)}`}
                            x={x}
                            y={y}
                            transform={`rotate(-90 ${x} ${y})`}
                            textAnchor="start"
                            fontSize={11}
                            fill="#333333"
                        >
                            {getLabel(gene)}
                        </text>
                    );
                })}

            </g>

            <g className="tree-carriage-rings">

                {model.tips.flatMap(tip => {

                    const genomeId = getTipId(tip);

                    const rowIndex =
                        rowByGenomeId.get(genomeId);

                    const point = positions.get(tip);

                    if (
                        rowIndex === undefined ||
                        !point
                    ) {
                        return [];
                    }

                    const displayName =
                        genomeRenames[genomeId] ?? genomeId;

                    const persistentColour =
                        highlightLookup.tipColours.get(genomeId);

                    const isSelectedGenome =
                        selection?.genomeId === genomeId;

                    const isDimmed =
                        Boolean(selection) && !isSelectedGenome;

                    return visibleGenes.map(
                        ({ gene, index }, columnIndex) => {

                            const geneId = getId(gene);

                            //Retrieves the carriage value using the original genome ID.
                            const present =
                                data.matrix[rowIndex]?.[index] === 1;

                            const colour = present
                                ? getGeneColour(gene, index)
                                : absentColour;

                            const x =
                                heatmapX +
                                columnIndex * columnStep;

                            const y =
                                point.y -
                                HORIZONTAL_ROW_HEIGHT / 2 +
                                1;

                            const isSelectedCell =
                                isSelectedGenome &&
                                selection?.geneId === geneId;

                            const className = [
                                "tree-carriage-segment",
                                isSelectedCell
                                    ? "tree-carriage-segment-active"
                                    : "",
                                isSelectedGenome && !isSelectedCell
                                    ? "tree-carriage-segment-highlighted"
                                    : "",
                                isDimmed
                                    ? "tree-carriage-segment-dimmed"
                                    : ""
                            ].filter(Boolean).join(" ");

                            return (
                                <rect
                                    key={`horizontal-cell-${genomeId}-${geneId}`}
                                    className={className}
                                    role="button"
                                    tabIndex={0}
                                    aria-label={
                                        `${displayName}, ${getLabel(gene)}: ` +
                                        (present ? "present" : "absent")
                                    }
                                    x={x}
                                    y={y}
                                    width={HORIZONTAL_CELL_WIDTH}
                                    height={HORIZONTAL_ROW_HEIGHT - 2}
                                    fill={colour}
                                    stroke={
                                        persistentColour ?? "#ffffff"
                                    }
                                    strokeWidth={
                                        persistentColour ? 1.5 : 0.6
                                    }
                                    onClick={() =>
                                        selectCarriageCell(
                                            genomeId,
                                            geneId
                                        )
                                    }
                                    onKeyDown={event => {

                                        if (
                                            event.key === "Enter" ||
                                            event.key === " "
                                        ) {
                                            event.preventDefault();

                                            selectCarriageCell(
                                                genomeId,
                                                geneId
                                            );
                                        }
                                    }}
                                >
                                    <title>
                                        {`${displayName} — ${getLabel(gene)}: ${
                                            present ? "Present" : "Absent"
                                        }`}
                                    </title>
                                </rect>
                            );
                        }
                    );
                })}

            </g>
        </>
    );
};

const RadialTreeCarriageScene = ({
    model, data, visibleGenes, genomeRenames, treeSettings,
    selection, highlightLookup, absentColour, getGeneColour,
    selectGenome, selectCarriageCell
}) => {
    const {
        nodes, tips, positions, rowByTip, angleStep, ringStart
    } = model;

    return (
        <>
                        <g
                            className="tree-carriage-branches"
                            fill="none"
                            stroke={treeSettings.branchColor}
                            strokeWidth={treeSettings.branchWidth}
                        >

                            {nodes.flatMap((node, nodeIndex) => {

                                //Skips terminal genomes because they have no children.
                                if (!node.children?.length) {
                                    return [];
                                }

                                //Retrieves the previously calculated position of this internal node.
                                const parentPosition = positions.get(node);

                                //Retrieves the positions of its first and last children.
                                //These define the angular extent of the connecting arc.
                                const first = positions.get(node.children[0]);
                                const last = positions.get(
                                    node.children[node.children.length - 1]
                                );

                                //Creates an array containing this node's SVG branch elements.
                                const elements = [];

                                const arc = branchArcPath(
                                    parentPosition.radius,
                                    first.angle,
                                    last.angle
                                );

                                //Retrieves any persistent highlight assigned to this connecting arc.
                                const arcColour = highlightLookup.arcColours.get(node);

                                if (arc) {

                                    elements.push(
                                        <path
                                            key={`arc-${nodeIndex}`}
                                            d={arc}
                                            stroke={arcColour ?? treeSettings.branchColor}
                                            strokeWidth={
                                                arcColour
                                                    ? Math.max(2.5, Number(treeSettings.branchWidth) * 1.7)
                                                    : treeSettings.branchWidth
                                            }
                                        />
                                    );
                                }

                                //Creates a radial branch for each child of the current node.
                                node.children.forEach((child, childIndex) => {

                                    //Retrieves the radial and angular position of the child.
                                    const childPosition = positions.get(child);

                                    //Calculates the branch starting point at the parent's radius.
                                    //Uses the child's angle to keep the branch radial.
                                    const start = polarPoint(
                                        parentPosition.radius,
                                        childPosition.angle
                                    );

                                    //Calculates the endpoint at the child's own radius.
                                    const end = polarPoint(
                                        childPosition.radius,
                                        childPosition.angle
                                    );

                                    //Retrieves the persistent highlight assigned to this branch.
                                    const branchColour = highlightLookup.branchColours.get(child);

                                    elements.push(
                                        <line
                                            key={`branch-${nodeIndex}-${childIndex}`}
                                            x1={start.x}
                                            y1={start.y}
                                            x2={end.x}
                                            y2={end.y}
                                            stroke={branchColour ?? treeSettings.branchColor}
                                            strokeWidth={
                                                branchColour
                                                    ? Math.max(2.5, Number(treeSettings.branchWidth) * 1.7)
                                                    : treeSettings.branchWidth
                                            }
                                        />
                                    );
                                });

                                //Returns the branch elements for this internal node.
                                return elements;
                            })}

                            {model.scalingActive && (
                                <g className="tree-carriage-tip-guides">

                                    {tips.map(tip => {

                                        //Retrieves the scaled position of the terminal genome.
                                        const position = positions.get(tip);

                                        if (
                                            !position ||
                                            position.radius >= TREE_RADIUS - 0.001
                                        ) {
                                            return null;
                                        }

                                        //Calculates the true endpoint of the terminal branch.
                                        const start = polarPoint(
                                            position.radius,
                                            position.angle
                                        );

                                        //Calculates the fixed alignment boundary for genome labels.
                                        const end = polarPoint(
                                            TREE_RADIUS,
                                            position.angle
                                        );

                                        const genomeId =
                                            tip.data.originalName || tip.data.name;

                                        return (
                                            <line
                                                key={`radial-tip-guide-${genomeId}`}
                                                className="tree-carriage-tip-guide"
                                                x1={start.x}
                                                y1={start.y}
                                                x2={end.x}
                                                y2={end.y}
                                            />
                                        );
                                    })}

                                </g>
                            )}

                            {treeSettings.showInternalNodes && (
                                <g className="tree-carriage-internal-nodes">

                                    {nodes
                                        .filter(node => node.children?.length)
                                        .map((node, index) => {

                                            const position = positions.get(node);

                                            const point = polarPoint(
                                                position.radius,
                                                position.angle
                                            );

                                            const image = treeSettings.internalNodeWhiteBackground
                                                ? treeSettings.internalNodeImageWhite
                                                : treeSettings.internalNodeImage;

                                            return (
                                                <g
                                                    key={`internal-node-${index}`}
                                                    transform={
                                                        position.radius > 0.001
                                                            ? `rotate(${getRadialNodeRotation(position.angle)} ${point.x} ${point.y})`
                                                            : undefined
                                                    }
                                                >

                                                    {renderCombinedNodeSymbol({
                                                        x: point.x,
                                                        y: point.y,
                                                        shape: treeSettings.internalNodeShape,
                                                        size: treeSettings.internalNodeSize,
                                                        colour:
                                                            highlightLookup.nodeColours.get(node) ??
                                                            treeSettings.internalNodeColor,
                                                        image
                                                    })}

                                                </g>
                                            );
                                        })}

                                </g>
                            )}

                        </g>

                        <g className="tree-carriage-labels">

                            {tips.map((tip, index) => {

                                const id =
                                    tip.data.originalName ||
                                    tip.data.name;

                                const name =
                                    genomeRenames[id] ?? id;

                                //Retrieves the tip's actual position in the selected distance model.
                                const tipPosition = positions.get(tip);

                                const angle = tipPosition.angle;

                                //Positions the tip symbol at its true scaled branch endpoint.
                                const tipPoint = polarPoint(
                                    tipPosition.radius,
                                    angle
                                );

                                //Keeps the genome label aligned with the concentric carriage rings.
                                const labelPoint = polarPoint(
                                    TREE_RADIUS + 12,
                                    angle
                                );

                                const degrees = angle * 180 / Math.PI;

                                const leftSide = Math.cos(angle) < 0;

                                const rotation = leftSide
                                    ? degrees + 180
                                    : degrees;

                                const displayName = name.length > 23
                                    ? `${name.slice(0, 20)}...`
                                    : name;

                                const isSelected =
                                    selection?.genomeId === id;
                                
                                //Retrieves the persistent highlight assigned to this genome.
                                const persistentHighlightColour =
                                    highlightLookup.tipColours.get(id);
                                
                                return (
                                    <g
                                        key={`tip-${index}`}
                                        className={
                                            `tree-carriage-tip ${
                                                isSelected
                                                    ? "tree-carriage-tip-selected"
                                                    : ""
                                            }`
                                        }
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`Select genome ${name}`}
                                        aria-pressed={isSelected}
                                        onClick={() => selectGenome(id)}
                                        onKeyDown={event => {

                                            if (
                                                event.key === "Enter" ||
                                                event.key === " "
                                            ) {
                                                event.preventDefault();
                                                selectGenome(id);
                                            }

                                        }}
                                    >

                                    <circle
                                        className="tree-carriage-tip-hitbox"
                                        cx={tipPoint.x}
                                        cy={tipPoint.y}
                                        r={Math.max(8, Number(treeSettings.externalNodeSize) || 3)}
                                    />

                                    {treeSettings.showExternalNodes && (
                                        <g
                                            className="tree-carriage-tip-marker"
                                            transform={
                                                `rotate(${getRadialNodeRotation(angle)} ${tipPoint.x} ${tipPoint.y})`
                                            }
                                        >

                                            {renderCombinedNodeSymbol({
                                                x: tipPoint.x,
                                                y: tipPoint.y,
                                                shape: treeSettings.externalNodeShape,
                                                size: treeSettings.externalNodeSize,
                                                colour:
                                                    persistentHighlightColour ??
                                                    treeSettings.externalNodeColor,
                                                image: treeSettings.externalNodeWhiteBackground
                                                    ? treeSettings.externalNodeImageWhite
                                                    : treeSettings.externalNodeImage
                                            })}

                                        </g>
                                    )}

                                    {persistentHighlightColour && !isSelected && (
                                        <circle
                                            className="tree-carriage-persistent-outline"
                                            cx={tipPoint.x}
                                            cy={tipPoint.y}
                                            r={Math.max(
                                                9,
                                                Number(treeSettings.externalNodeSize) + 4 || 9
                                            )}
                                            style={{
                                                stroke: persistentHighlightColour
                                            }}
                                        />
                                    )}

                                    {isSelected && (
                                        <circle
                                            className="tree-carriage-selected-outline"
                                            cx={tipPoint.x}
                                            cy={tipPoint.y}
                                            r={Math.max(
                                                8,
                                                Number(treeSettings.externalNodeSize) + 3 || 8
                                            )}
                                        />
                                    )}

                                        {treeSettings.showLabels && (
                                            <text
                                                transform={
                                                    `translate(${labelPoint.x},${labelPoint.y}) rotate(${rotation})`
                                                }
                                                textAnchor={leftSide ? "end" : "start"}
                                                dominantBaseline="middle"
                                                fontSize={treeSettings.fontSize}
                                                fontWeight={treeSettings.boldLabels ? "700" : "normal"}
                                                fontStyle={treeSettings.italicLabels ? "italic" : "normal"}
                                                fill={persistentHighlightColour ?? treeSettings.labelColor}
                                            >
                                                <title>{name}</title>
                                                {displayName}
                                            </text>
                                        )}

                                    </g>
                                );
                            })}

                        </g>


                        <g className="tree-carriage-rings">

                            {tips.flatMap((tip, tipIndex) => {

                                //Retrieves the original tree-tip identifier.
                                const genomeId =
                                    tip.data.originalName ||
                                    tip.data.name;

                                //Finds the corresponding row in the gene-carriage matrix.
                                //Uses the validated identifier mapping rather than assuming row order.
                                const rowIndex = rowByTip.get(genomeId);

                                //Retrieves the genome's current display name for tooltips.
                                const genomeName =
                                    genomeRenames[genomeId] ??
                                    genomeId;
                                
                                //Determines whether this genome matches the current selection.
                                const isSelectedGenome =
                                    selection?.genomeId === genomeId;
                                
                                //Retrieves the persistent highlight assigned to this genome.
                                const persistentHighlightColour =
                                    highlightLookup.tipColours.get(genomeId);

                                //Calculates the angular boundary preceding this genome.
                                //Uses the same angular ordering as the tree tips.
                                const startAngle =
                                    -Math.PI / 2 +
                                    tipIndex * angleStep;

                                //Calculates the angular boundary following this genome.
                                const endAngle =
                                    startAngle + angleStep;

                                //Creates one ring segment for every gene in this genome.
                                return visibleGenes.map(({ gene, index: geneIndex }, ringIndex) => {

                                    //Retrieves the binary carriage result for this genome and gene.
                                    //A value of 1 indicates a qualifying BLAST match.
                                    const present =
                                        data.matrix[rowIndex][geneIndex] === 1;

                                    //Assigns the gene-specific colour when detected.
                                    //Uses the editable absence colour when no qualifying match exists.
                                    const colour = present
                                        ? getGeneColour(gene, geneIndex)
                                        : absentColour;

                                    //Calculates the inner radius of this gene's ring.
                                    //The gene index determines how far the ring lies from the tree.
                                    const innerRadius =
                                        ringStart +
                                        ringIndex * (RING_WIDTH + RING_GAP);

                                    //Calculates the outer radius of this gene's ring.
                                    const outerRingRadius =
                                        innerRadius + RING_WIDTH;

                                    //Retrieves the gene's display label for hover information.
                                    const geneName = getLabel(gene);

                                    //Determines whether this specific genome-gene combination is selected.
                                    const isSelectedCell =
                                        isSelectedGenome &&
                                        selection?.geneId === getId(gene);

                                    //Builds the SVG classes used to highlight or dim carriage segments.
                                    const segmentClass = [
                                        "tree-carriage-segment",
                                        selection && !isSelectedGenome
                                            ? "tree-carriage-segment-dimmed"
                                            : "",
                                        isSelectedGenome
                                            ? "tree-carriage-segment-highlighted"
                                            : "",
                                        isSelectedCell
                                            ? "tree-carriage-segment-active"
                                            : ""
                                    ].filter(Boolean).join(" ");

                                    //Creates the coloured SVG segment representing this result.
                                    //Adds a tooltip identifying the genome, gene and carriage status.
                                    return (
                                        <path
                                            key={`ring-${tipIndex}-${geneIndex}`}
                                            className={segmentClass}
                                            d={ringSegmentPath(
                                                innerRadius,
                                                outerRingRadius,
                                                startAngle,
                                                endAngle
                                            )}
                                            fill={colour}
                                            stroke={persistentHighlightColour ?? "#ffffff"}
                                            strokeWidth={persistentHighlightColour ? 1.5 : 0.6}
                                            role="button"
                                            tabIndex={0}
                                            aria-pressed={isSelectedCell}
                                            aria-label={
                                                `${genomeName}, ${geneName}: ${
                                                    present
                                                        ? "Qualifying BLAST match detected"
                                                        : "No qualifying BLAST match"
                                                }`
                                            }
                                            onClick={() =>
                                                selectCarriageCell(genomeId, getId(gene))
                                            }
                                            onKeyDown={event => {

                                                if (
                                                    event.key === "Enter" ||
                                                    event.key === " "
                                                ) {
                                                    event.preventDefault();

                                                    selectCarriageCell(
                                                        genomeId,
                                                        getId(gene)
                                                    );
                                                }

                                            }}
                                        >
                                            <title>
                                                {`${genomeName} | ${geneName}: ${
                                                    present
                                                        ? "Qualifying BLAST match detected"
                                                        : "No qualifying BLAST match"
                                                }`}
                                            </title>
                                        </path>
                                    );
                                });
                            })}

                        </g>
        </>
    );
};

export {
    PhylogeneticScaleBar,
    HorizontalTreeCarriageScene,
    RadialTreeCarriageScene
};
