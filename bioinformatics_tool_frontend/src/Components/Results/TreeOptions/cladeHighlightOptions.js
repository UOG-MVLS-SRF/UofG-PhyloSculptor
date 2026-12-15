import React from "react";

const CladeHighlightOptions = ({
    state,
    onChange,
    onToggle,
    onAddHighlight,
    onRemoveHighlight
}) => {

    return (
        <div className="tree-clade-accordion">
            <div
                className="tree-tooltip-target"
                data-tooltip="Highlight all branches, nodes and isolates belonging to a selected clade."
            >
                <button
                    type="button"
                    className="tree-colour-toggle"
                    onClick={onToggle}
                >
                    Highlight clade
                    <span>
                        {state.showCladeOptions ? "▲" : "▼"}
                    </span>
                </button>
            </div>

            {state.showCladeOptions && (
                <div className="tree-highlight-options">

                    <div className="tree-option tree-option-stacked">
                        <label htmlFor="selectedClade">
                            Clade:
                        </label>

                        <select
                            id="selectedClade"
                            name="selectedClade"
                            value={state.selectedClade}
                            onChange={onChange}
                        >
                            <option value="">
                                Select clade
                            </option>

                            {state.cladeOptions.map(clade => (
                                <option
                                    key={clade.id}
                                    value={clade.id}
                                >
                                    {clade.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="tree-option">
                        <label htmlFor="cladeColor">
                            Colour:
                        </label>

                        <input
                            id="cladeColor"
                            name="cladeColor"
                            type="color"
                            value={state.cladeColor}
                            onChange={onChange}
                        />
                    </div>

                    <button
                        type="button"
                        className="tree-highlight-button"
                        onClick={onAddHighlight}
                        disabled={!state.selectedClade}
                    >
                        Add clade highlight
                    </button>

                    {Object.entries(state.highlightedClades).length > 0 && (
                        <div className="tree-highlight-list">

                            {Object.entries(state.highlightedClades).map(
                                ([cladeId, color]) => {

                                    const clade = state.cladeOptions.find(
                                        option => option.id === cladeId
                                    );

                                    return (
                                        <div
                                            key={cladeId}
                                            className="tree-highlight-item"
                                        >
                                            <span
                                                className="tree-highlight-swatch"
                                                style={{ backgroundColor: color }}
                                            />

                                            <span className="tree-highlight-name">
                                                {clade ? clade.label : "Clade"}
                                            </span>

                                            <button
                                                type="button"
                                                className="tree-highlight-remove"
                                                onClick={() =>
                                                    onRemoveHighlight(cladeId)
                                                }
                                            >
                                                ×
                                            </button>
                                        </div>
                                    );
                                }
                            )}

                        </div>
                    )}

                </div>
            )}
        </div>
    );
};

export default CladeHighlightOptions;