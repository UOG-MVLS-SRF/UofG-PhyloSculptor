import React from "react";

import { applyNodeSymbols,rotateRadialSymbols } from "./TreeOptions/nodeSymbols";
import BasicTreeOptions from "./TreeOptions/basicTreeOptions";
import NodeOptions  from "./TreeOptions/nodeOptions";
import IsolateHighlightOptions  from "./TreeOptions/isolateHighlightOptions";
import CladeHighlightOptions  from "./TreeOptions/cladeHighlightOptions";
import RenameOptions from "./TreeOptions/renameOptions";
import DownloadOptions from "./TreeOptions/downloadOptions";
import LabelOptions from "./TreeOptions/labelOptions";
import ColourOptions from "./TreeOptions/colourOptions";

import { createDefaultTreeState, createResetTreeState } from "./TreeUtils/treeDefaults";
import { processNodeImage } from "./TreeUtils/imageProcessing";
import { exportTree } from "./TreeUtils/treeExport";
import { applyTreeHighlights } from "./TreeUtils/treeHighlighting";
import { prepareTreeData, getCladeId } from "./TreeUtils/treeData";
import { styleTreeLabels,styleTreeBranchesAndRenames } from "./TreeUtils/treeStyling";
import {
    applyRTLMirroring,
    applyRadialScale,
    centreRadialTree,
    calculateTreeDimensions,
    calculateTreeSizing
} from "./TreeUtils/treeLayout";
import {
    attachRTLNavigation,
    attachNonRTLZoomBehavior,
    attachNonRTLWheelZoom
} from "./TreeUtils/treeNavigation";

class TreeViewer extends React.Component {

    constructor(props) {
        super(props);

        this.state = createDefaultTreeState();
    }
    
    // Toggles accordion options
    toggleOption = optionName => () => {
        this.setState(prevState => ({
            [optionName]: !prevState[optionName]
        }));
    };

    // Use shared names when provided by Results.js.
    // Otherwise, retain the tree's existing local rename behaviour.
    getIsolateRenames = () => {
        return this.props.genomeRenames ?? this.state.isolateRenames;
    };

    //Highlights a given Isolate branch
	addIsolateHighlight = () => {
		const isolateName = this.state.selectedIsolate;

		if (!isolateName) {
			return;
		}

		this.setState(prevState => ({
			highlightedIsolates: {
				...prevState.highlightedIsolates,
				[isolateName]: prevState.highlightColor
			}
		}));
	}

    //Removes a given highlight
	removeIsolateHighlight = isolateName => {
		this.setState(prevState => {
			const highlightedIsolates = { ...prevState.highlightedIsolates };

			delete highlightedIsolates[isolateName];

			return {
				highlightedIsolates
			};
		});
	}

    //Highlights a whole given clade
    addCladeHighlight = () => {
        if (!this.state.selectedClade) {
            return;
        }

        this.setState(prevState => ({
            highlightedClades: {
                ...prevState.highlightedClades,
                [prevState.selectedClade]: prevState.cladeColor
            }
        }));
    }

    //Removes highlights from a Clade
    removeCladeHighlight = cladeId => {
        this.setState(prevState => {
            const highlightedClades = { ...prevState.highlightedClades };

            delete highlightedClades[cladeId];

            return {
                highlightedClades
            };
        });
    }

    // Rename an isolate without modifying the original Newick data.
    renameIsolate = () => {
        const isolateName = this.state.selectedRenameIsolate;
        const newName = this.state.renameValue.trim();

        if (!isolateName || !newName) {
            return;
        }

        if (this.props.onGenomeRename) {

            // Share the change with the heatmap.
            this.props.onGenomeRename(isolateName, newName);

            this.setState({ renameValue: "" });

        } else {

            this.setState(prevState => ({
                isolateRenames: {
                    ...prevState.isolateRenames,
                    [isolateName]: newName
                },
                renameValue: ""
            }));

        }
    };

    //Returns a selected isolate to the default name
    restoreIsolateNames = () => {

        if (this.props.onResetGenomeRenames) {
            this.props.onResetGenomeRenames();
        }

        this.setState({
            selectedRenameIsolate: "",
            renameValue: "",
            isolateRenames: {}
        });
    };

    //Returns the renamed version of an isolate, if it exists
    getDisplayName = isolateName => {
        return this.getIsolateRenames()[isolateName] ?? isolateName;
    };
    
    //Renders the tree when the module loads
	componentDidMount() {
		this.renderTree();
	}

    //Updates the tree based on supplied information
	componentDidUpdate(prevProps, prevState) {
		if (
			prevProps.newick !== this.props.newick ||
            prevProps.genomeRenames !== this.props.genomeRenames ||
			prevState.layout !== this.state.layout ||
			prevState.scaling !== this.state.scaling ||
			prevState.alignTips !== this.state.alignTips ||
			prevState.showLabels !== this.state.showLabels ||
			prevState.fontSize !== this.state.fontSize ||
            prevState.boldLabels !== this.state.boldLabels ||
            prevState.italicLabels !== this.state.italicLabels ||
			prevState.width !== this.state.width ||
			prevState.height !== this.state.height ||
			prevState.branchColor !== this.state.branchColor ||
			prevState.labelColor !== this.state.labelColor ||
			prevState.highlightedIsolates !== this.state.highlightedIsolates ||
            prevState.highlightedClades !== this.state.highlightedClades ||
            prevState.isolateRenames !== this.state.isolateRenames ||
            prevState.internalNodeShape !== this.state.internalNodeShape ||
            prevState.internalNodeSize !== this.state.internalNodeSize ||
            prevState.internalNodeColor !== this.state.internalNodeColor ||
            prevState.externalNodeShape !== this.state.externalNodeShape ||
            prevState.externalNodeSize !== this.state.externalNodeSize ||
            prevState.externalNodeColor !== this.state.externalNodeColor ||
            prevState.showInternalNodes !== this.state.showInternalNodes ||
            prevState.showExternalNodes !== this.state.showExternalNodes ||
            prevState.internalNodeImage !== this.state.internalNodeImage ||
            prevState.externalNodeImage !== this.state.externalNodeImage ||
            prevState.internalNodeWhiteBackground !== this.state.internalNodeWhiteBackground ||
            prevState.externalNodeWhiteBackground !== this.state.externalNodeWhiteBackground   
		) {
			this.renderTree();
		}
	}

    //Updates user choices
    handleOptionChange = e => {
        const { name, value, type, checked } = e.target;

        let nextValue = type === "checkbox" ? checked : value;

        //Returns to Automatic scaling if unset
        if ((name === "width" || name === "height") && value === "") {
            nextValue = null;
        }

        this.setState({
            [name]: nextValue
        });
    }

    downloadTree = () => {
        const container = document.getElementById("tree-container");
        const svg = container ? container.querySelector("svg") : null;

        if (!svg) {
            console.error("ERROR: No rendered tree SVG found");
            return;
        }

        exportTree(svg, {
            downloadFormat: this.state.downloadFormat,
            includeBackground: this.state.includeBackground
        });
    }

    //returns the zoom to 0
    resetZoom = () => {
        this.setState(
            { zoomLevel: 1.1 },
            () => this.renderTree()
        );
    }

    //returns all values to default
    resetView = () => {
        this.setState(createResetTreeState());

        if (this.props.onResetGenomeRenames) {
            this.props.onResetGenomeRenames();
        }
    };
    
    //Handles creation and updating of the Zoom slider.
    handleZoomSlider = e => {
        const targetZoom = Number(e.target.value);

        this.setState({
            zoomLevel: targetZoom
        });

        if (this.state.layout === "right-to-left") {
            if (this.applyRTLZoom) {
                this.applyRTLZoom(targetZoom);
            }

            return;
        }
        
        if (!this.nonRTLZoomBehavior || !this.nonRTLZoomSvg) {
            return;
        }

        this.nonRTLZoomSvg.call(
            this.nonRTLZoomBehavior.scaleTo,
            targetZoom
        );
    }

    getOriginalName = node => {
        return node?.data?.originalName || node?.data?.name || "";
    }

    //Renders the actual tree
	renderTree = () => {
		if (!this.props.newick) {
			console.error("ERROR: No Newick supplied");
			return;
		}

		const container = document.getElementById("tree-container");
            
		if (!container) {
			console.error("ERROR: Tree container not found");
			return;
		}

		container.innerHTML = "";

		try {
			// Prepare the tree and extract isolate/clade information
            const {
                tree,
                isolateNames,
                internalNodes,
                cladeOptions
            } = prepareTreeData(this.props.newick, {
                layout: this.state.layout,
                scaling: this.state.scaling,
                isolateRenames: this.getIsolateRenames()
            });

            // Update the available isolates when they change
            if (
                isolateNames.length !== this.state.isolateNames.length ||
                isolateNames.some(
                    (name, index) => name !== this.state.isolateNames[index]
                )
            ) {
                this.setState({ isolateNames });
            }

            // Update the available clades when they change
            if (
                cladeOptions.length !== this.state.cladeOptions.length ||
                cladeOptions.some((clade, index) =>
                    clade.id !== this.state.cladeOptions[index]?.id ||
                    clade.label !== this.state.cladeOptions[index]?.label
                )
            ) {
                this.setState({ cladeOptions });
            }

            //Intialises basic plot variables
			const isCircular = this.state.layout === "circular";
			const isRightToLeft = this.state.layout === "right-to-left";

            // Calculate the SVG dimensions
            const {
                treeWidth,
                treeHeight
            } = calculateTreeDimensions(container, {
                isCircular,
                width: this.state.width,
                height: this.state.height
            });

            // Calculate font, symbol and highlight scaling
            const {
                tipScale,
                displayFontSize,
                highlightBranchWidth,
                highlightTracerWidth
            } = calculateTreeSizing({
                tipCount: tree.getTips().length,
                isCircular,
                fontSize: this.state.fontSize
            });

            //Renders the tree, taking user input into account
            const renderer = tree.render({
                container: "#tree-container",
                width: treeWidth,
                height: treeHeight,
                layout: "left-to-right",
                "is-radial": isCircular,
                "align-tips": this.state.alignTips,
                "left-right-spacing": "fit-to-size",
                "top-bottom-spacing": "fit-to-size",
                "font-size": isCircular ? displayFontSize : 14,
                "show-labels": this.state.showLabels,
                "show-scale": this.state.scaling,
                brush: false,
                zoom: !isRightToLeft,
                "annular-limit": isCircular ? 0.1 : 0.5,
	            "max-radius": isCircular ? (Math.min(treeWidth, treeHeight) / 2) - 40 : 768,
            });

            // Connect non-RTL zoom events to React state
            if (!isRightToLeft && renderer.zoomBehavior) {

                attachNonRTLZoomBehavior(
                    renderer,
                    zoomLevel => this.setState({ zoomLevel })
                );

                this.nonRTLZoomBehavior = renderer.zoomBehavior;
                this.nonRTLZoomSvg = renderer.svg;
            }

            //Creates the node for printing the tree
            const svgNode = renderer.svg && typeof renderer.svg.node === "function"
                ? renderer.svg.node()
                : null;

            if (!svgNode) {
                return;
            }

            svgNode.style.width = `${treeWidth}px`;
            svgNode.style.height = `${treeHeight}px`;
            svgNode.setAttribute("width", treeWidth);
            svgNode.setAttribute("height", treeHeight);

            // Apply initial radial scaling
            if (isCircular) {
                applyRadialScale(svgNode);
            }

            // Apply font formatting to tree labels
            styleTreeLabels(svgNode, {
                displayFontSize,
                labelColor: this.state.labelColor,
                boldLabels: this.state.boldLabels,
                italicLabels: this.state.italicLabels
            });

            // Applies configurable node symbols
            applyNodeSymbols(svgNode, tipScale, this.state);

            // Apply branch colours and isolate renames
            styleTreeBranchesAndRenames(svgNode, {
                branchColor: this.state.branchColor,
                isolateRenames: this.getIsolateRenames(),
                isCircular,
                getOriginalName: this.getOriginalName
            });
            
            // Apply clade and isolate highlights
            applyTreeHighlights({
                svgNode,
                internalNodes,
                highlightedClades: this.state.highlightedClades,
                highlightedIsolates: this.state.highlightedIsolates,
                getCladeId,
                highlightBranchWidth,
                highlightTracerWidth
            });

            // Apply right-to-left mirroring
            if (isRightToLeft) {

                const { treeGroup, mirrorGroup } = applyRTLMirroring(
                    svgNode,
                    treeWidth
                );

                // Initialise RTL navigation
                if (treeGroup && mirrorGroup) {

                    this.applyRTLZoom = attachRTLNavigation(
                        svgNode,
                        mirrorGroup,
                        treeGroup,
                        treeWidth,
                        this.state.zoomLevel,
                        zoomLevel => this.setState({ zoomLevel })
                    );
                }
            }

            svgNode.querySelectorAll(".branch, .branch-tracer").forEach(branch => {
                branch.style.vectorEffect = "non-scaling-stroke";
            });

            container.appendChild(svgNode);

            //Updates the zoom slider based on manual scrolling      
            if (!isRightToLeft) {

                attachNonRTLWheelZoom(svgNode, zoomLevel => {

                    this.nonRTLZoomLevel = zoomLevel;

                    clearTimeout(this.zoomStateTimeout);

                    this.zoomStateTimeout = setTimeout(() => {
                        this.setState({
                            zoomLevel: this.nonRTLZoomLevel
                        });
                    }, 25);
                });
            }

            // Centre the radial tree after attaching the SVG
            if (isCircular) {
                centreRadialTree(svgNode, treeWidth, treeHeight);
            }

			if (isRightToLeft) {
				const offset = container.clientWidth - treeWidth;

				svgNode.style.position = "relative";
				svgNode.style.left = `${offset}px`;
			}

            // Rotate node symbols only after the SVG has been
            // attached and all radial transforms have been applied
            if (isCircular) {
                rotateRadialSymbols(svgNode, renderer.radial_center);
            }

            // Ensure node symbols are drawn above branches and tracers
            svgNode.querySelectorAll(".internal-node, .node").forEach(nodeGroup => {

                const symbol = nodeGroup.querySelector(".tree-node-symbol");

                if (!symbol) {
                    return;
                }

                // Find the outermost symbol element within this node group.
                // This preserves any rotation wrappers around the symbol.
                let symbolElement = symbol;

                while (
                    symbolElement.parentElement &&
                    symbolElement.parentElement !== nodeGroup
                ) {
                    symbolElement = symbolElement.parentElement;
                }

                // Move the complete symbol (including rotation) to the front.
                if (symbolElement.parentElement === nodeGroup) {
                    nodeGroup.appendChild(symbolElement);
                }

            });


		} catch (error) {
			console.error("TREE RENDER ERROR:", error);
			console.error(error.stack);
		}
	}

    // Handles uploading custom node symbols
    handleNodeSymbolUpload = async (event, nodeType) => {

        const file = event.target.files?.[0];

        if (!file) {
            return;
        }

        try {
            // Process and crop the uploaded image
            const {
                transparentImageData,
                whiteImageData
            } = await processNodeImage(file);

            // Store the processed images in React state
            this.setState({
                [`${nodeType}NodeImage`]: transparentImageData,
                [`${nodeType}NodeImageWhite`]: whiteImageData,
                [`${nodeType}NodeShape`]: "custom"
            });

        } catch (error) {
            console.error("ERROR: Could not process node symbol", error);
            alert(error.message || "Could not process the uploaded symbol.");
        }
    }

    //Renders the input options and the tree. Can't comment in here!
	render() {
		return (
			<div className="tree-viewer-wrapper">
                <div className="tree-display-row">
				<div className="tree-viewer-main">
					<div
						id="tree-container"
						className="tree-viewer"
					></div>
				</div>
                <div className="tree-zoom-control">
                    <span className="tree-zoom-label">+</span>

                    <input
                        type="range"
                        className="tree-zoom-slider"
                        min="0.25"
                        max="5"
                        step="0.01"
                        value={this.state.zoomLevel}
                        onInput={this.handleZoomSlider}
                    />

                    <span className="tree-zoom-label">−</span>
                </div>
                </div>
				<div className="tree-options-panel">

                    <DownloadOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showSaveOptions")}
                        onDownload={this.downloadTree}
                    />

                    <div className="tree-view-buttons">
                        <button
                            type="button"
                            className="tree-view-button"
                            onClick={this.resetZoom}
                            data-tooltip="Return the tree to its initial zoom and position."
                        >
                            Reset zoom
                        </button>

                        <button
                            type="button"
                            className="tree-view-button"
                            onClick={this.resetView}
                            data-tooltip="Restore all tree settings, colours and highlights to their defaults."
                        >
                            Reset tree
                        </button>
                    </div>

                    <BasicTreeOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                    />

                    <LabelOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showLabelOptions")}
                    />

                    <NodeOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onUpload={this.handleNodeSymbolUpload}
                        onToggleNode={this.toggleOption("showNodeOptions")}
                        onToggleInternal={this.toggleOption("showInternalNodeOptions")}
                        onToggleExternal={this.toggleOption("showExternalNodeOptions")}
                    />

                    <ColourOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showColourOptions")}
                    />

                    <IsolateHighlightOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showHighlightOptions")}
                        onAddHighlight={this.addIsolateHighlight}
                        onRemoveHighlight={this.removeIsolateHighlight}
                        getDisplayName={this.getDisplayName}
                    />

                    <CladeHighlightOptions
                        state={this.state}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showCladeOptions")}
                        onAddHighlight={this.addCladeHighlight}
                        onRemoveHighlight={this.removeCladeHighlight}
                    />

                    <RenameOptions
                        state={{
                            ...this.state,
                            isolateRenames: this.getIsolateRenames()
                        }}
                        onChange={this.handleOptionChange}
                        onToggle={this.toggleOption("showRenameOptions")}
                        onRename={this.renameIsolate}
                        onRestore={this.restoreIsolateNames}
                    />

				</div>

			</div>
		);
	}
}

export default TreeViewer;