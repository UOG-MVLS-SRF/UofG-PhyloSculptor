import React from "react";
import LabelOptions from "../TreeOptions/labelOptions";
import ColourOptions from "../TreeOptions/colourOptions";
import NodeOptions from "../TreeOptions/nodeOptions";
import RenameOptions from "../TreeOptions/renameOptions";
import IsolateHighlightOptions from "../TreeOptions/isolateHighlightOptions";
import CladeHighlightOptions from "../TreeOptions/cladeHighlightOptions";
import DownloadOptions from "../TreeOptions/downloadOptions";
import {
    getId, getLabel
} from "./treeCarriageGeometry";

const TreeCarriageSettings = ({
    activeSettingsTab, setActiveSettingsTab,
    visibleGenes, data, geneColours, onResetGeneColours,
    geneSearch, setGeneSearch, absentColour, onGeneColourChange,
    getGeneColour, treeSettings, resetTreeSettings,
    handleTreeOptionChange, model, isolateNames, genomeRenames,
    toggleTreeAccordion, handleNodeSymbolUpload, cladeOptions,
    addIsolateHighlight, removeIsolateHighlight,
    addCladeHighlight, removeCladeHighlight,
    renameSelectedGenome, restoreGenomeNames,
    pngScale, setPngScale, isExporting, exportError,
    handleExportCombined
}) => (
    <aside className="tree-carriage-key">
        <div
            className="tree-carriage-settings-tabs"
            role="tablist"
            aria-label="Combined viewer settings"
        >

            <button
                type="button"
                id="tree-carriage-tree-tab"
                role="tab"
                aria-selected={activeSettingsTab === "tree"}
                aria-controls="tree-carriage-tree-panel"
                className={
                    activeSettingsTab === "tree"
                        ? "tree-carriage-settings-tab active"
                        : "tree-carriage-settings-tab"
                }
                onClick={() => setActiveSettingsTab("tree")}
            >
                Tree settings
            </button>

            <button
                type="button"
                id="tree-carriage-heatmap-tab"
                role="tab"
                aria-selected={activeSettingsTab === "heatmap"}
                aria-controls="tree-carriage-heatmap-panel"
                className={
                    activeSettingsTab === "heatmap"
                        ? "tree-carriage-settings-tab active"
                        : "tree-carriage-settings-tab"
                }
                onClick={() => setActiveSettingsTab("heatmap")}
            >
                Heatmap settings
            </button>

            <button
                type="button"
                id="tree-carriage-export-tab"
                role="tab"
                className={
                    `tree-carriage-settings-tab ${
                        activeSettingsTab === "export" ? "active" : ""
                    }`
                }
                aria-selected={activeSettingsTab === "export"}
                aria-controls="tree-carriage-export-panel"
                onClick={() => setActiveSettingsTab("export")}
            >
                Export
            </button>

        </div>

        {activeSettingsTab === "heatmap" && (
        <div
            id="tree-carriage-heatmap-panel"
            role="tabpanel"
            aria-labelledby="tree-carriage-heatmap-tab"
        >
        <div className="tree-carriage-key-heading">

            <h4>Gene colour key</h4>

            <button
                type="button"
                className="tree-carriage-key-reset"
                onClick={onResetGeneColours}
                disabled={Object.keys(geneColours).length === 0}
            >
                Restore default colours
            </button>

        </div>

        <label className="tree-carriage-key-search">
            Search genes
            <input
                type="search"
                className="tree-carriage-gene-search"
                value={geneSearch}
                onChange={e => setGeneSearch(e.target.value)}
                placeholder="Filter genes..."
            />
        </label>

        <p className="tree-carriage-key-count">
            Showing {visibleGenes.length} of {data.genes.length} genes
        </p>

        {visibleGenes.length === 0 && (
            <p className="tree-carriage-no-genes">
                No genes match your search.
            </p>
        )}

        <label className="tree-carriage-key-absence">

            <input
                type="color"
                className="tree-carriage-colour-input"
                value={absentColour}
                onChange={e =>
                    onGeneColourChange("__absent__", e.target.value)
                }
                aria-label="Change absence colour"
                title="Change absence colour"
            />

            <span>No qualifying BLAST match</span>

        </label>

        {visibleGenes.map(({ gene, index }) => (

            <label
                className="tree-carriage-key-item"
                key={getId(gene)}
            >

                <input
                    type="color"
                    className="tree-carriage-colour-input"
                    value={getGeneColour(gene, index)}
                    onChange={e =>
                        onGeneColourChange(getId(gene), e.target.value)
                    }
                    aria-label={`Change colour for ${getLabel(gene)}`}
                    title={`Change colour for ${getLabel(gene)}`}
                />

                <span>{getLabel(gene)}</span>

            </label>
        ))}

        </div>
        )}

        {activeSettingsTab === "tree" && (
            <div
                id="tree-carriage-tree-panel"
                role="tabpanel"
                aria-labelledby="tree-carriage-tree-tab"
                className="tree-carriage-tree-settings"
            >

                <div className="tree-options-panel tree-carriage-accordion-panel">

                    <div className="tree-view-buttons">

                        <button
                            type="button"
                            className="tree-view-button"
                            onClick={resetTreeSettings}
                        >
                            Reset tree settings
                        </button>

                    </div>

                    <div className="tree-option">
                        <label htmlFor="combined-tree-layout">
                            Layout:
                        </label>

                        <select
                            id="combined-tree-layout"
                            name="layout"
                            value={treeSettings.layout}
                            onChange={handleTreeOptionChange}
                        >
                            <option value="circular">Radial</option>
                            <option value="left-to-right">Left to right</option>
                            <option value="right-to-left">Right to left</option>
                        </select>
                    </div>

                    <div
                        className="tree-option"
                        data-tooltip="Use the evolutionary branch lengths stored in the Newick file."
                    >
                        <label htmlFor="combined-scaling">
                            Scale branches:
                        </label>

                        <input
                            id="combined-scaling"
                            name="scaling"
                            type="checkbox"
                            checked={Boolean(treeSettings.scaling)}
                            onChange={handleTreeOptionChange}
                        />
                    </div>

                    {treeSettings.scaling && !model.branchLengthsAvailable && (
                        <p
                            className="tree-carriage-scaling-warning"
                            role="status"
                        >
                            Branch-length scaling is unavailable for this tree.
                            Every non-root branch must have a valid, non-negative
                            Newick length, with at least one positive length.
                            The unscaled layout is being displayed instead.
                        </p>
                    )}

                    <div className="tree-option">

                        <label htmlFor="combined-showLabels">
                            Show labels:
                        </label>

                        <input
                            id="combined-showLabels"
                            name="showLabels"
                            type="checkbox"
                            checked={treeSettings.showLabels}
                            onChange={handleTreeOptionChange}
                        />

                    </div>

                    <LabelOptions
                        state={treeSettings}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showLabelOptions")
                        }
                    />

                    <NodeOptions
                        state={treeSettings}
                        onChange={handleTreeOptionChange}
                        onUpload={handleNodeSymbolUpload}
                        onToggleNode={() =>
                            toggleTreeAccordion("showNodeOptions")
                        }
                        onToggleInternal={() =>
                            toggleTreeAccordion("showInternalNodeOptions")
                        }
                        onToggleExternal={() =>
                            toggleTreeAccordion("showExternalNodeOptions")
                        }
                    />

                    <ColourOptions
                        state={treeSettings}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showColourOptions")
                        }
                    />

                    <IsolateHighlightOptions
                        state={{
                            ...treeSettings,
                            isolateNames,
                            isolateRenames: genomeRenames
                        }}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showHighlightOptions")
                        }
                        onAddHighlight={addIsolateHighlight}
                        onRemoveHighlight={removeIsolateHighlight}
                        getDisplayName={genomeId =>
                            genomeRenames[genomeId] ?? genomeId
                        }
                    />

                    <CladeHighlightOptions
                        state={{
                            ...treeSettings,
                            cladeOptions
                        }}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showCladeOptions")
                        }
                        onAddHighlight={addCladeHighlight}
                        onRemoveHighlight={removeCladeHighlight}
                    />

                    <RenameOptions
                        state={{
                            ...treeSettings,
                            isolateNames,
                            isolateRenames: genomeRenames
                        }}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showRenameOptions")
                        }
                        onRename={renameSelectedGenome}
                        onRestore={restoreGenomeNames}
                    />

                </div>

            </div>
        )}

        {activeSettingsTab === "export" && (
            <div
                id="tree-carriage-export-panel"
                role="tabpanel"
                aria-labelledby="tree-carriage-export-tab"
                className="tree-carriage-export-settings"
            >

                <div className="tree-options-panel tree-carriage-accordion-panel">

                    <DownloadOptions
                        state={treeSettings}
                        onChange={handleTreeOptionChange}
                        onToggle={() =>
                            toggleTreeAccordion("showSaveOptions")
                        }
                        onDownload={handleExportCombined}
                    />

                    {treeSettings.downloadFormat === "png" && (
                        <label className="tree-carriage-export-scale">

                            PNG resolution

                            <select
                                value={pngScale}
                                onChange={event =>
                                    setPngScale(Number(event.target.value))
                                }
                            >
                                <option value={1}>1× - Standard</option>
                                <option value={2}>2× - High</option>
                                <option value={3}>3× - Very high</option>
                            </select>

                        </label>
                    )}

                    <p className="tree-carriage-export-note">
                        Exports include the complete tree, visible gene-carriage
                        rings and gene-colour key, regardless of zoom position.
                    </p>

                    {isExporting && (
                        <p role="status">
                            Preparing visualisation...
                        </p>
                    )}

                    {exportError && (
                        <p className="tree-carriage-export-error" role="alert">
                            {exportError}
                        </p>
                    )}

                </div>

            </div>
        )}

    </aside>
);

export default TreeCarriageSettings;
