import React from "react";

const RenameOptions = ({
    state,
    onChange,
    onToggle,
    onRename,
    onRestore
}) => {

    return (
        <div className="tree-rename-accordion">
            <div
                className="tree-tooltip-target"
                data-tooltip="Change the displayed name of an isolate."
            >
                <button
                    type="button"
                    className="tree-colour-toggle"
                    onClick={onToggle}
                >
                    Rename isolates
                    <span>
                        {state.showRenameOptions ? "▲" : "▼"}
                    </span>
                </button>
            </div>

            {state.showRenameOptions && (
                <div className="tree-highlight-options">

                    <div className="tree-option tree-option-stacked">
                        <label htmlFor="selectedRenameIsolate">
                            Isolate:
                        </label>

                        <select
                            id="selectedRenameIsolate"
                            name="selectedRenameIsolate"
                            value={state.selectedRenameIsolate}
                            onChange={onChange}
                        >
                            <option value="">Select isolate</option>

                            {state.isolateNames.map(isolateName => (
                                <option
                                    key={isolateName}
                                    value={isolateName}
                                >
                                    {state.isolateRenames[isolateName] || isolateName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="tree-option tree-option-stacked">
                        <label htmlFor="renameValue">
                            New name:
                        </label>

                        <input
                            id="renameValue"
                            name="renameValue"
                            type="text"
                            value={state.renameValue}
                            onChange={onChange}
                        />
                    </div>

                    <button
                        type="button"
                        className="tree-highlight-button"
                        onClick={onRename}
                        disabled={
                            !state.selectedRenameIsolate ||
                            !state.renameValue.trim()
                        }
                    >
                        Rename
                    </button>

                    <button
                        type="button"
                        className="tree-highlight-button tree-restore-button"
                        onClick={onRestore}
                        disabled={Object.keys(state.isolateRenames).length === 0}
                        data-tooltip="Restore all renamed isolates to their original names."
                    >
                        Restore original names
                    </button>

                </div>
            )}
        </div>
    );
};

export default RenameOptions;