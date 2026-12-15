import React, {
    useMemo, useLayoutEffect, useEffect, useCallback, useRef, useState
} from "react";
import { phylotree } from "phylotree";
import "./TreeCarriageViewer.css";
import {
    exportTreeCarriage
} from "./TreeCarriageUtils/treeCarriageExport";
import {
    createDefaultTreeState
} from "./TreeUtils/treeDefaults";
import {
    processNodeImage
} from "./TreeUtils/imageProcessing";
import TreeCarriageSettings from "./TreeCarriageUtils/TreeCarriageSettings";
import {
    TREE_RADIUS, OUTER_PADDING, DEFAULT_ABSENT_COLOUR,
    MIN_ZOOM, MAX_ZOOM, ZOOM_STEP,
    HORIZONTAL_TREE_WIDTH, HORIZONTAL_PADDING,
    LABEL_SPACE, RING_WIDTH, RING_GAP,
    calculateBranchLengthInfo, buildHorizontalGeometry,
    getId, getLabel, getDefaultGeneColour
} from "./TreeCarriageUtils/treeCarriageGeometry";
import {
    PhylogeneticScaleBar,
    HorizontalTreeCarriageScene,
    RadialTreeCarriageScene
} from "./TreeCarriageUtils/treeCarriageScenes";

//Renders a circular tree surrounded by gene-carriage rings.
function TreeCarriageViewer({
    newick,
    data,
    compatibility,
    genomeRenames = {},
    geneColours = {},
    onGeneColourChange,
    onResetGeneColours,
    onGenomeRename,
    onResetGenomeRenames
}) {

    //Stores the PNG export resolution, defaulting to high-resolution output.
    const [pngScale, setPngScale] = useState(3);

    //Tracks export errors and the progress of file generation.
    const [exportError, setExportError] = useState("");
    const [isExporting, setIsExporting] = useState(false);

    //Creates a reference to the scrollable circular plot container.
    const plotRef = useRef(null);

    //Stores the SVG and the group containing the complete visualisation.
    const svgRef = useRef(null);
    const sceneRef = useRef(null);

    //Stores the zoom slider so its value can be updated without rerendering.
    const zoomSliderRef = useRef(null);

    //Stores the current zoom and pan offsets in SVG coordinates.
    const viewRef = useRef({
        scale: 1,
        x: 0,
        y: 0
    });

    //Stores the active pointer-drag interaction.
    const dragRef = useRef(null);

    //Prevents a completed drag from accidentally selecting a genome.
    const suppressClickUntilRef = useRef(0);

    //Applies zoom and pan to the combined tree and carriage SVG group.
    const applyViewTransform = useCallback(nextView => {

        viewRef.current = nextView;

        if (sceneRef.current) {

            const { scale, x, y } = nextView;

            sceneRef.current.setAttribute(
                "transform",
                `translate(${x} ${y}) scale(${scale})`
            );
        }

        if (zoomSliderRef.current) {
            zoomSliderRef.current.value = String(nextView.scale);
        }

    }, []);

    //Changes the zoom level while keeping the chosen anchor point stationary.
    const changeZoom = useCallback((
        requestedScale,
        anchorX = 0,
        anchorY = 0
    ) => {

        const previous = viewRef.current;

        const numericScale = Number(requestedScale);

        if (!Number.isFinite(numericScale)) {
            return;
        }

        //Restricts zooming to the configured minimum and maximum.
        const scale = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, numericScale)
        );

        const ratio = scale / previous.scale;

        //Calculates the translation required to preserve the zoom anchor.
        const x =
            anchorX - (anchorX - previous.x) * ratio;

        const y =
            anchorY - (anchorY - previous.y) * ratio;

        applyViewTransform({
            scale,
            x,
            y
        });

    }, [applyViewTransform]);

    //Restores the original fit-to-view zoom and centred position.
    const resetZoom = useCallback(() => {

        applyViewTransform({
            scale: 1,
            x: 0,
            y: 0
        });

    }, [applyViewTransform]);

    //Converts browser pointer coordinates into the SVG coordinate system.
    const getSvgPoint = useCallback((clientX, clientY) => {

        const svg = svgRef.current;

        if (!svg) {
            return null;
        }

        const matrix = svg.getScreenCTM();

        if (!matrix) {
            return null;
        }

        const point = svg.createSVGPoint();

        point.x = clientX;
        point.y = clientY;

        return point.matrixTransform(matrix.inverse());

    }, []);

    //Stores which settings panel is currently displayed.
    const [activeSettingsTab, setActiveSettingsTab] = useState("tree");

    //Stores the tree-specific display settings.
    const createCombinedTreeSettings = () => ({
        ...createDefaultTreeState(),

        layout: "circular",

        //Defines the branch thickness used by the combined SVG.
        branchWidth: 1.5
    });

    const [treeSettings, setTreeSettings] = useState(createCombinedTreeSettings);

    //Updates tree settings using the event format expected by TreeOptions components.
    const handleTreeOptionChange = event => {

        const { name, type, value, checked } = event.target;

        let nextValue = type === "checkbox" ? checked : value;

        //Converts numeric inputs to numbers before storing their values.
        if (type === "number") {

            const numericValue = Number(value);

            if (!Number.isFinite(numericValue)) {
                return;
            }

            if (name === "fontSize") {
                nextValue = Math.max(8, Math.min(30, numericValue));
            } else if (name === "branchWidth") {
                nextValue = Math.max(0.5, Math.min(5, numericValue));
            } else if (
                name === "internalNodeSize" ||
                name === "externalNodeSize"
            ) {
                nextValue = Math.max(1, Math.min(30, numericValue));
            } else {
                nextValue = numericValue;
            }
        }

        setTreeSettings(previous => ({
            ...previous,
            [name]: nextValue
        }));
    };

    //Expands or collapses an existing TreeOptions accordion.
    const toggleTreeAccordion = optionName => {

        setTreeSettings(previous => ({
            ...previous,
            [optionName]: !previous[optionName]
        }));
    };

    //Adds or updates a persistent highlight for the selected isolate.
    const addIsolateHighlight = () => {

        const isolateId = treeSettings.selectedIsolate;

        if (!isolateId) {
            return;
        }

        setTreeSettings(previous => ({
            ...previous,
            highlightedIsolates: {
                ...previous.highlightedIsolates,
                [isolateId]: previous.highlightColor
            }
        }));
    };

    //Removes a persistent isolate highlight without affecting other highlights.
    const removeIsolateHighlight = isolateId => {

        setTreeSettings(previous => {

            const highlightedIsolates = {
                ...previous.highlightedIsolates
            };

            delete highlightedIsolates[isolateId];

            return {
                ...previous,
                highlightedIsolates
            };
        });
    };

    //Adds or updates a persistent highlight for the selected clade.
    const addCladeHighlight = () => {

        const cladeId = treeSettings.selectedClade;

        if (!cladeId) {
            return;
        }

        setTreeSettings(previous => ({
            ...previous,
            highlightedClades: {
                ...previous.highlightedClades,
                [cladeId]: previous.cladeColor
            }
        }));
    };

    //Removes a persistent clade highlight without affecting other highlights.
    const removeCladeHighlight = cladeId => {

        setTreeSettings(previous => {

            const highlightedClades = {
                ...previous.highlightedClades
            };

            delete highlightedClades[cladeId];

            return {
                ...previous,
                highlightedClades
            };
        });
    };

    //Renames the selected genome using the shared Results.js state.
    const renameSelectedGenome = () => {

        //Retrieves the selected original genome identifier.
        const genomeId = treeSettings.selectedRenameIsolate;

        //Retrieves the requested display name.
        const newName = treeSettings.renameValue.trim();

        if (!genomeId || !newName) {
            return;
        }

        //Updates the name across all viewers.
        onGenomeRename(genomeId, newName);

        //Clears the text field after applying the new name.
        setTreeSettings(previous => ({
            ...previous,
            renameValue: ""
        }));
    };

    //Restores the original genome names across all viewers.
    const restoreGenomeNames = () => {

        onResetGenomeRenames();

        //Clears the selected genome and pending rename.
        setTreeSettings(previous => ({
            ...previous,
            selectedRenameIsolate: "",
            renameValue: ""
        }));
    };

    //Processes custom images uploaded for internal nodes or external tips.
    const handleNodeSymbolUpload = async (event, nodeType) => {

        //Retrieves the uploaded image.
        const file = event.target.files?.[0];

        if (!file) {
            return;
        }

        try {

            //Creates transparent and white-background versions of the image.
            const {
                transparentImageData,
                whiteImageData
            } = await processNodeImage(file);

            //Stores both versions and selects the custom-symbol shape.
            setTreeSettings(previous => ({
                ...previous,
                [`${nodeType}NodeImage`]: transparentImageData,
                [`${nodeType}NodeImageWhite`]: whiteImageData,
                [`${nodeType}NodeShape`]: "custom"
            }));

        } catch (error) {

            console.error("Could not process node symbol:", error);

            alert(
                error.message ||
                "Could not process the uploaded node symbol."
            );
        }
    };

    //Restores the default tree display settings.
    const resetTreeSettings = () => {
        setTreeSettings(createCombinedTreeSettings());
    };

    //Stores the selected genome and optionally its selected gene.
    const [selection, setSelection] = useState(null);

    //Stores the current gene-search term.
    const [geneSearch, setGeneSearch] = useState("");

    //Selects a genome when its tree tip or label is clicked.
    const selectGenome = genomeId => {

        setSelection(previous => {

            if (
                previous?.genomeId === genomeId &&
                previous?.geneId === null
            ) {
                return null;
            }

            return {
                genomeId,
                geneId: null
            };
        });
    };

    //Selects a gene-carriage segment and its corresponding genome.
    const selectCarriageCell = (genomeId, geneId) => {

        setSelection(previous => {

            if (
                previous?.genomeId === genomeId &&
                previous?.geneId === geneId
            ) {
                return null;
            }

            return {
                genomeId,
                geneId
            };
        });
    };

    //Creates a list of genes matching the current search.
    const visibleGenes = useMemo(() => {

        //Converts the search term to lowercase for case-insensitive matching.
        const search = geneSearch.trim().toLowerCase();

        //Associates each gene with its original position in the dataset.
        return (data?.genes ?? [])
            .map((gene, index) => ({
                gene,
                index
            }))
            .filter(({ gene }) => {

                //Retrieves both the original ID and the displayed label.
                const id = String(getId(gene) ?? "").toLowerCase();
                const label = String(getLabel(gene)).toLowerCase();

                //Includes every gene when the search box is empty.
                return !search ||
                    id.includes(search) ||
                    label.includes(search);
            });

    }, [data, geneSearch]);

    //Prepares the tree geometry and genome-to-matrix mapping.
    const model = useMemo(() => {

        //Prevents rendering when either dataset is missing or incompatible.
        if (!newick || !data || !compatibility?.compatible) {
            return null;
        }

        //Parses the Newick string into a phylogenetic tree hierarchy.
        const tree = new phylotree(newick);

        //Retrieves the root node of the parsed phylogeny.
        const root = tree.nodes;

        //Retrieves the terminal nodes, representing individual genomes.
        const tips = root.leaves();

        //Counts the genomes represented in the phylogenetic tree.
        const tipCount = tips.length;

        //Prevents circular geometry calculations when the tree has no tips.
        if (tipCount === 0) {
            return null;
        }

        //Creates a lookup from original tree-tip identifiers to JSON matrix rows.
        const rowByTip = new Map(
            compatibility.tipIds.map((id, index) => [
                id,
                compatibility.rowIndices[index]
            ])
        );
        
        //Retrieves the cumulative evolutionary distances in the Newick tree.
        const branchLengthInfo = calculateBranchLengthInfo(root);

        //Enables proportional scaling only when valid distances are available.
        const scalingActive =
            treeSettings.scaling &&
            branchLengthInfo.available;

        //Calculates the angular space allocated to each genome.
        //Together, the tree tips occupy the entire 360-degree circle.
        const angleStep = (2 * Math.PI) / tipCount;

        //Determines the maximum number of branching levels in the tree.
        //This is used to distribute internal nodes across the tree radius.
        const maxDepth = Math.max(
            1,
            ...tips.map(tip => tip.depth)
        );

        //Creates a lookup containing the angular and radial position of every node.
        const positions = new Map();

        //Assigns positions to the terminal nodes before positioning internal nodes.
        tips.forEach((tip, index) => {

            //Places the first genome near the top of the circle.
            //The half-step offset centres each tip within its carriage segment.
            const angle =
                -Math.PI / 2 +
                (index + 0.5) * angleStep;

            //Positions tips using evolutionary distance when scaling is enabled.
            //Preserves the original aligned cladogram positions otherwise.
            const radius = scalingActive
                ? (
                    branchLengthInfo.distances.get(tip) /
                    branchLengthInfo.maxDistance
                ) * TREE_RADIUS
                : TREE_RADIUS;

            positions.set(tip, {
                angle,
                radius
            });
        });

        //Retrieves every node, including internal nodes and terminal genomes.
        const nodes = root.descendants();

        //Processes internal nodes from the tips towards the root.
        //This ensures every child has a known position before its parent is positioned.
        [...nodes]
            .sort((a, b) => b.depth - a.depth)
            .forEach(node => {

                //Skips terminal nodes because their positions are already assigned.
                if (!node.children || node.children.length === 0) {
                    return;
                }

                //Retrieves the angular position of the first child.
                const first = positions.get(node.children[0]);

                //Retrieves the angular position of the final child.
                const last = positions.get(
                    node.children[node.children.length - 1]
                );

                //Calculates internal-node positions using the selected distance model.
                const radius = scalingActive
                    ? (
                        branchLengthInfo.distances.get(node) /
                        branchLengthInfo.maxDistance
                    ) * TREE_RADIUS
                    : (node.depth / maxDepth) * TREE_RADIUS;

                positions.set(node, {
                    angle: (first.angle + last.angle) / 2,
                    radius
                });
            });

        //Calculates sufficient space for genome labels before the first gene ring.
        //Maintains consistent spacing when the label font size changes.
        const ringStart = TREE_RADIUS + LABEL_SPACE;

        //Calculates the outer boundary using only the visible genes.
        //Prevents empty spaces when individual gene rings are filtered out.
        const outerRadius =
            ringStart +
            visibleGenes.length * (RING_WIDTH + RING_GAP);

        //Returns the prepared tree and geometry needed for SVG rendering.
        return {
            root,
            nodes,
            tips,
            positions,
            rowByTip,
            angleStep,
            ringStart,
            outerRadius,
            branchDistances: branchLengthInfo.distances,
            maxBranchDistance: branchLengthInfo.maxDistance,
            branchLengthsAvailable: branchLengthInfo.available,
            scalingActive
        };

    }, [
        newick,
        data,
        compatibility,
        visibleGenes.length,
        treeSettings.scaling
    ]);

    //Calculates the horizontal layout without modifying the radial tree model.
    const horizontalGeometry = useMemo(() => {

        if (!model || treeSettings.layout === "circular") {
            return null;
        }

        return buildHorizontalGeometry({
            model,
            visibleGenes,
            genomeRenames,
            fontSize: treeSettings.fontSize,
            layout: treeSettings.layout
        });

    }, [
        model,
        visibleGenes,
        genomeRenames,
        treeSettings.fontSize,
        treeSettings.layout
    ]);

    const isolateNames = useMemo(() => (
        model
            ? model.tips
                .map(tip =>
                    tip.data.originalName || tip.data.name
                )
                .sort()
            : []
    ), [model]);

    //Builds the available clades from the original phylogenetic tree.
    const cladeOptions = useMemo(() => {

        if (!model) {
            return [];
        }

        return model.nodes
            .filter(node =>
                node.parent &&
                node.children?.length
            )
            .map(node => {

                //Retrieves all descendant genome IDs in tree order.
                const tipIds = node.leaves().map(tip =>
                    tip.data.originalName || tip.data.name
                );

                //Creates the same stable clade identifier used by TreeViewer.
                const id = [...tipIds].sort().join("|");

                //Retrieves the currently displayed names of the outermost tips.
                const firstId = tipIds[0];
                const lastId = tipIds[tipIds.length - 1];

                const firstName =
                    genomeRenames[firstId] ?? firstId;

                const lastName =
                    genomeRenames[lastId] ?? lastId;

                //Identifies clades directly below the tree root.
                const isRootClade = !node.parent.parent;

                const label = isRootClade
                    ? `Root → ${lastName} (${tipIds.length} isolates)`
                    : `${firstName} → ${lastName} (${tipIds.length} isolates)`;

                return {
                    id,
                    label,
                    tips: tipIds,
                    node
                };
            });

    }, [model, genomeRenames]);

    //Calculates persistent highlight colours for branches, nodes and genomes.
    const highlightLookup = useMemo(() => {

        const branchColours = new Map();
        const arcColours = new Map();
        const nodeColours = new Map();
        const tipColours = new Map();

        if (!model) {
            return {
                branchColours,
                arcColours,
                nodeColours,
                tipColours
            };
        }

        //Retrieves the clades that have an assigned highlight colour.
        const activeClades = cladeOptions
            .filter(clade =>
                treeSettings.highlightedClades?.[clade.id]
            )
            .sort((a, b) =>
                b.tips.length - a.tips.length
            );

        //Colours larger clades first so more specific clades take priority.
        activeClades.forEach(clade => {

            const colour =
                treeSettings.highlightedClades[clade.id];

            //Retrieves the selected clade and all its descendants.
            clade.node.descendants().forEach(node => {

                //Colours the radial branch leading to this node.
                branchColours.set(node, colour);

                if (node.children?.length) {

                    //Colours connecting arcs and internal node symbols.
                    arcColours.set(node, colour);
                    nodeColours.set(node, colour);

                } else {

                    //Colours the corresponding genome label and ring outlines.
                    const genomeId =
                        node.data.originalName || node.data.name;

                    tipColours.set(genomeId, colour);
                }
            });
        });

        //Connects original genome identifiers to their tree-tip nodes.
        const tipById = new Map(
            model.tips.map(tip => [
                tip.data.originalName || tip.data.name,
                tip
            ])
        );

        //Applies isolate highlights after clade highlights.
        //Gives individual isolates priority when highlights overlap.
        Object.entries(
            treeSettings.highlightedIsolates ?? {}
        ).forEach(([genomeId, colour]) => {

            const tip = tipById.get(genomeId);

            if (!tip) {
                return;
            }

            //Colours the terminal branch and selected genome.
            branchColours.set(tip, colour);
            tipColours.set(genomeId, colour);

            //Colours the immediate ancestral node.
            if (tip.parent) {
                nodeColours.set(tip.parent, colour);
            }
        });

        return {
            branchColours,
            arcColours,
            nodeColours,
            tipColours
        };

    }, [
        model,
        cladeOptions,
        treeSettings.highlightedClades,
        treeSettings.highlightedIsolates
    ]);

    //Centres the plot and restores fit-to-view when its geometry changes.
    useLayoutEffect(() => {

        const container = plotRef.current;

        if (!container || !model) {
            return;
        }

        //Restores the appropriate starting position after changing layouts.
        if (treeSettings.layout === "circular") {

            container.scrollLeft = Math.max(
                0,
                (container.scrollWidth - container.clientWidth) / 2
            );

            container.scrollTop = Math.max(
                0,
                (container.scrollHeight - container.clientHeight) / 2
            );

        } else {

            //Shows the left-hand root first in left-to-right mode.
            //Shows the right-hand root first in right-to-left mode.
            container.scrollLeft =
                treeSettings.layout === "right-to-left"
                    ? Math.max(
                        0,
                        container.scrollWidth - container.clientWidth
                    )
                    : 0;

            container.scrollTop = 0;
        }

        resetZoom();

    }, [
        model,
        resetZoom,
        treeSettings.layout,
        horizontalGeometry?.width,
        horizontalGeometry?.height
    ]);

    //Records the initial pointer position before a potential pan.
    const handlePanStart = event => {

        //Allows dragging with the primary mouse button or touch pointer.
        if (event.button !== 0 || dragRef.current) {
            return;
        }

        dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY,
            dragging: false
        };
    };

    //Pans the complete SVG after the pointer has moved beyond the click threshold.
    const handlePanMove = event => {

        const drag = dragRef.current;

        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }

        //Distinguishes an intentional drag from a normal click.
        if (!drag.dragging) {

            const distance = Math.hypot(
                event.clientX - drag.startX,
                event.clientY - drag.startY
            );

            if (distance < 5) {
                return;
            }

            drag.dragging = true;

            //Keeps receiving pointer movements outside the SVG while dragging.
            event.currentTarget.setPointerCapture(event.pointerId);
        }

        //Converts the previous and current pointer positions into SVG coordinates.
        const previousPoint = getSvgPoint(
            drag.lastX,
            drag.lastY
        );

        const currentPoint = getSvgPoint(
            event.clientX,
            event.clientY
        );

        if (previousPoint && currentPoint) {

            const previousView = viewRef.current;

            //Moves the entire tree and carriage visualisation together.
            applyViewTransform({
                scale: previousView.scale,
                x: previousView.x + currentPoint.x - previousPoint.x,
                y: previousView.y + currentPoint.y - previousPoint.y
            });
        }

        drag.lastX = event.clientX;
        drag.lastY = event.clientY;
    };

    //Finishes a pointer drag and restores normal click interactions.
    const handlePanEnd = event => {

        const drag = dragRef.current;

        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }

        if (drag.dragging) {

            //Prevents the release of a drag from selecting a carriage segment.
            suppressClickUntilRef.current = performance.now() + 150;

            if (
                event.currentTarget.hasPointerCapture(event.pointerId)
            ) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
        }

        dragRef.current = null;
    };

    //Cancels an unfinished drag when the pointer leaves the plot.
    const handlePanLeave = () => {

        if (dragRef.current && !dragRef.current.dragging) {
            dragRef.current = null;
        }
    };

    //Pans the plot using arrow keys when the SVG itself has keyboard focus.
    const handlePlotKeyDown = event => {

        if (event.target !== event.currentTarget) {
            return;
        }

        const step = 30;

        let dx = 0;
        let dy = 0;

        switch (event.key) {

            case "ArrowLeft":
                dx = -step;
                break;

            case "ArrowRight":
                dx = step;
                break;

            case "ArrowUp":
                dy = -step;
                break;

            case "ArrowDown":
                dy = step;
                break;

            default:
                return;
        }

        event.preventDefault();

        const previousView = viewRef.current;

        applyViewTransform({
            scale: previousView.scale,
            x: previousView.x + dx,
            y: previousView.y + dy
        });
    };

    //Enables cursor-centred mouse-wheel zooming.
    useEffect(() => {

        const svg = svgRef.current;

        if (!svg || !model) {
            return;
        }

        const handleWheel = event => {

            event.preventDefault();

            //Converts the pointer position into SVG coordinates.
            const point = getSvgPoint(
                event.clientX,
                event.clientY
            );

            if (!point) {
                return;
            }

            //Normalises mouse-wheel and trackpad scroll units.
            const multiplier =
                event.deltaMode === 1
                    ? 16
                    : event.deltaMode === 2
                        ? 100
                        : 1;

            const delta = Math.max(
                -200,
                Math.min(200, event.deltaY * multiplier)
            );

            //Calculates a smooth zoom factor from the scroll distance.
            const factor = Math.exp(-delta * 0.0015);

            changeZoom(
                viewRef.current.scale * factor,
                point.x,
                point.y
            );
        };

        svg.addEventListener(
            "wheel",
            handleWheel,
            { passive: false }
        );

        return () => {
            svg.removeEventListener("wheel", handleWheel);
        };

    }, [model, changeZoom, getSvgPoint]);

    //Displays a fallback message when compatible data are unavailable.
    if (!model) {
        return <p>Compatible tree-carriage data are required.</p>;
    }


    //Retrieves the previously calculated tree structure and geometry.
    const { tips, rowByTip, outerRadius } = model;


    //Retrieves the customised absence colour, or uses the default grey.
    //The reserved key is shared with GeneCarriageViewer.
    const absentColour =
        geneColours["__absent__"] ?? DEFAULT_ABSENT_COLOUR;


    //Retrieves the customised colour for a gene when available.
    const getGeneColour = (gene, index) =>
        geneColours[getId(gene)] ?? getDefaultGeneColour(index);


    //Calculates the SVG boundary needed to contain the tree, labels and rings.
    const extent = outerRadius + OUTER_PADDING;

    //Calculates the width and height of the square SVG viewBox.
    const svgSize = extent * 2;

    //Determines which tree layout is currently active.
    const isCircular = treeSettings.layout === "circular";

    //Calculates the SVG dimensions for the selected layout.
    const plotViewBox = isCircular
        ? `${-extent} ${-extent} ${svgSize} ${svgSize}`
        : `0 0 ${horizontalGeometry?.width ?? 1} ${horizontalGeometry?.height ?? 1}`;
    
    //Positions the phylogenetic scale bar within the selected SVG layout.
    const scaleBarX = isCircular
        ? -extent + 42
        : treeSettings.layout === "right-to-left"
            ? horizontalGeometry.width - HORIZONTAL_PADDING - 14
            : HORIZONTAL_PADDING + 14;

    //Places the scale bar near the bottom of the displayed visualisation.
    const scaleBarY = isCircular
        ? extent - 18
        : horizontalGeometry.height - 14;

    //Reverses the scale-bar direction for right-to-left trees.
    const scaleBarDirection =
        treeSettings.layout === "right-to-left"
            ? -1
            : 1;
    //Exports the complete combined tree and gene-carriage visualisation.
    const handleExportCombined = async () => {

        //Prevents multiple exports from running simultaneously.
        if (isExporting) {
            return;
        }

        setExportError("");
        setIsExporting(true);

        try {

            //Builds the colour-key entries from the currently visible genes.
            const legendItems = visibleGenes.map(({ gene, index }) => ({
                label: getLabel(gene),
                colour: getGeneColour(gene, index)
            }));

            //Includes the absence colour in the exported key.
            legendItems.push({
                label: "No qualifying BLAST match",
                colour: absentColour
            });

            //Creates and downloads the complete visualisation.
            await exportTreeCarriage({
                svgNode: svgRef.current,
                sceneNode: sceneRef.current,
                legendItems,
                downloadFormat: treeSettings.downloadFormat,
                includeBackground: treeSettings.includeBackground,
                pngScale
            });

        } catch (error) {

            //Reports export failures without affecting the current viewer.
            console.error("Combined visualisation export failed:", error);

            setExportError(
                error.message || "Could not export the visualisation."
            );

        } finally {

            //Restores the export controls after completion or failure.
            setIsExporting(false);
        }
    };

    //Finds the original gene index associated with the selected segment.
    const selectedGeneIndex = selection?.geneId == null
        ? -1
        : data.genes.findIndex(
            gene => getId(gene) === selection.geneId
        );

    //Finds the carriage matrix row associated with the selected genome.
    const selectedGenomeRow = selection
        ? rowByTip.get(selection.genomeId)
        : undefined;

    //Retrieves the selected gene-carriage result when both identifiers exist.
    const selectedGenePresent =
        selectedGeneIndex >= 0 &&
        selectedGenomeRow !== undefined
            ? data.matrix[selectedGenomeRow][selectedGeneIndex] === 1
            : null;
            

    //Renders the circular phylogeny, genome labels, carriage rings and colour key.
    return (
        <div className="tree-carriage-viewer">

            <h3>Interactive tree + gene carriage</h3>

            <p className="tree-carriage-summary">
                {tips.length} tree tips × {visibleGenes.length} genes
            </p>
            
            {selection && (
                <div className="tree-carriage-selection">

                    <span>
                        <strong>Selected genome:</strong>{" "}
                        {genomeRenames[selection.genomeId] ?? selection.genomeId}
                    </span>

                    {selectedGeneIndex >= 0 && (
                        <span>
                            <strong>Gene:</strong>{" "}
                            {getLabel(data.genes[selectedGeneIndex])}
                            {" - "}
                            {selectedGenePresent
                                ? "Qualifying BLAST match detected"
                                : "No qualifying BLAST match"
                            }
                        </span>
                    )}

                    <button
                        type="button"
                        onClick={() => setSelection(null)}
                    >
                        Clear selection
                    </button>

                </div>
            )}

            <div className="tree-carriage-layout">

                <div className="tree-carriage-plot-shell">

                    <div
                        className="tree-carriage-zoom-controls"
                        role="group"
                        aria-label="Combined tree zoom controls"
                    >

                        <button
                            type="button"
                            title="Zoom out"
                            aria-label="Zoom out"
                            onClick={() =>
                                changeZoom(viewRef.current.scale / ZOOM_STEP)
                            }
                        >
                            −
                        </button>

                        <input
                            ref={zoomSliderRef}
                            type="range"
                            min={MIN_ZOOM}
                            max={MAX_ZOOM}
                            step="0.01"
                            defaultValue="1"
                            aria-label="Zoom level"
                            title="Adjust zoom level"
                            onChange={event =>
                                changeZoom(Number(event.target.value))
                            }
                        />

                        <button
                            type="button"
                            title="Zoom in"
                            aria-label="Zoom in"
                            onClick={() =>
                                changeZoom(viewRef.current.scale * ZOOM_STEP)
                            }
                        >
                            +
                        </button>

                        <button
                            type="button"
                            className="tree-carriage-zoom-reset"
                            title="Restore the original centred view"
                            onClick={resetZoom}
                        >
                            Reset zoom
                        </button>

                        </div>

                        <div
                            className={
                                `tree-carriage-plot ${
                                    isCircular ? "" : "tree-carriage-plot-horizontal"
                                }`
                            }
                            ref={plotRef}
                        >

                    <svg
                        ref={svgRef}
                        viewBox={plotViewBox}
                        role="group"
                        tabIndex={0}
                        aria-label="Interactive phylogenetic tree with gene-carriage data. Drag to pan, scroll to zoom, or use arrow keys to pan."
                        onPointerDown={handlePanStart}
                        onPointerMove={handlePanMove}
                        onPointerUp={handlePanEnd}
                        onPointerCancel={handlePanEnd}
                        onPointerLeave={handlePanLeave}
                        onKeyDown={handlePlotKeyDown}
                        onClickCapture={event => {

                            if (performance.now() < suppressClickUntilRef.current) {
                                event.preventDefault();
                                event.stopPropagation();
                            }

                        }}
                        style={
                            isCircular
                                ? undefined
                                : {
                                    minWidth: `${Math.max(
                                        900,
                                        horizontalGeometry?.width ?? 900
                                    )}px`,
                                    maxWidth: "none",
                                    maxHeight: "none"
                                }
                        }
                    >
                        <g
                            ref={sceneRef}
                            className="tree-carriage-scene"
                        >
                            {isCircular ? (
                                <RadialTreeCarriageScene
                                    model={model}
                                    data={data}
                                    visibleGenes={visibleGenes}
                                    genomeRenames={genomeRenames}
                                    treeSettings={treeSettings}
                                    selection={selection}
                                    highlightLookup={highlightLookup}
                                    absentColour={absentColour}
                                    getGeneColour={getGeneColour}
                                    selectGenome={selectGenome}
                                    selectCarriageCell={selectCarriageCell}
                                />
                            ) : (
                                <HorizontalTreeCarriageScene
                                    model={model}
                                    geometry={horizontalGeometry}
                                    data={data}
                                    visibleGenes={visibleGenes}
                                    genomeRenames={genomeRenames}
                                    treeSettings={treeSettings}
                                    selection={selection}
                                    highlightLookup={highlightLookup}
                                    absentColour={absentColour}
                                    getGeneColour={getGeneColour}
                                    selectGenome={selectGenome}
                                    selectCarriageCell={selectCarriageCell}
                                />
                            )}
                        {model.scalingActive && (
                            <PhylogeneticScaleBar
                                maxDistance={model.maxBranchDistance}
                                treeSpan={
                                    isCircular
                                        ? TREE_RADIUS
                                        : HORIZONTAL_TREE_WIDTH
                                }
                                x={scaleBarX}
                                y={scaleBarY}
                                direction={scaleBarDirection}
                            />
                        )}

                    </g>
                    </svg>

                </div>
                </div>

                <TreeCarriageSettings
                    activeSettingsTab={activeSettingsTab}
                    setActiveSettingsTab={setActiveSettingsTab}
                    visibleGenes={visibleGenes}
                    data={data}
                    geneColours={geneColours}
                    onResetGeneColours={onResetGeneColours}
                    geneSearch={geneSearch}
                    setGeneSearch={setGeneSearch}
                    absentColour={absentColour}
                    onGeneColourChange={onGeneColourChange}
                    getGeneColour={getGeneColour}
                    treeSettings={treeSettings}
                    resetTreeSettings={resetTreeSettings}
                    handleTreeOptionChange={handleTreeOptionChange}
                    model={model}
                    isolateNames={isolateNames}
                    genomeRenames={genomeRenames}
                    toggleTreeAccordion={toggleTreeAccordion}
                    handleNodeSymbolUpload={handleNodeSymbolUpload}
                    cladeOptions={cladeOptions}
                    addIsolateHighlight={addIsolateHighlight}
                    removeIsolateHighlight={removeIsolateHighlight}
                    addCladeHighlight={addCladeHighlight}
                    removeCladeHighlight={removeCladeHighlight}
                    renameSelectedGenome={renameSelectedGenome}
                    restoreGenomeNames={restoreGenomeNames}
                    pngScale={pngScale}
                    setPngScale={setPngScale}
                    isExporting={isExporting}
                    exportError={exportError}
                    handleExportCombined={handleExportCombined}
                />

            </div>

        </div>
    );
}

export default TreeCarriageViewer;
