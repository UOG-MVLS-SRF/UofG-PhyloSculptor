import React from "react";

const IsolateHighlightOptions = ({
    state,
    onChange,
    onToggle,
    onAddHighlight,
    onRemoveHighlight,
    getDisplayName
}) => {

    return (
        <div className="tree-highlight-accordion">
            <div
                className="tree-tooltip-target"
                data-tooltip="Highlight an individual isolate, its terminal branch and its immediate ancestral node."
            >
                <button
                    type="button"
                    className="tree-colour-toggle"
                    onClick={onToggle}
                >
                    Highlight isolates
                    <span>
                        {state.showHighlightOptions ? "▲" : "▼"}
                    </span>
                </button>
            </div>

            {state.showHighlightOptions && (
                <div className="tree-highlight-options">

                    {/* Isolate selection */}
                    <div className="tree-option tree-option-stacked">
                        <label htmlFor="selectedIsolate">
                            Isolate:
                        </label>

                        <select
                            id="selectedIsolate"
                            name="selectedIsolate"
                            value={state.selectedIsolate}
                            onChange={onChange}
                        >
                            <option value="">
                                Select isolate
                            </option>

                            {state.isolateNames.map(isolateName => (
                                <option
                                    key={isolateName}
                                    value={isolateName}
                                >
                                    {getDisplayName(isolateName)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Highlight colour */}
                    <div className="tree-option">
                        <label htmlFor="highlightColor">
                            Colour:
                        </label>

                        <input
                            id="highlightColor"
                            name="highlightColor"
                            type="color"
                            value={state.highlightColor}
                            onChange={onChange}
                        />
                    </div>

                    {/* Add highlight */}
                    <button
                        type="button"
                        className="tree-highlight-button"
                        onClick={onAddHighlight}
                        disabled={!state.selectedIsolate}
                    >
                        Add highlight
                    </button>

                    {/* Existing highlights */}
                    {Object.entries(state.highlightedIsolates).length > 0 && (
                        <div className="tree-highlight-list">

                            {Object.entries(state.highlightedIsolates).map(
                                ([isolateName, color]) => (
                                    <div
                                        key={isolateName}
                                        className="tree-highlight-item"
                                    >
                                        <span
                                            className="tree-highlight-swatch"
                                            style={{ backgroundColor: color }}
                                        />

                                        <span className="tree-highlight-name">
                                            {getDisplayName(isolateName)}
                                        </span>

                                        <button
                                            type="button"
                                            className="tree-highlight-remove"
                                            onClick={() =>
                                                onRemoveHighlight(isolateName)
                                            }
                                        >
                                            ×
                                        </button>
                                    </div>
                                )
                            )}

                        </div>
                    )}

                </div>
            )}
        </div>
    );
};

export default IsolateHighlightOptions;