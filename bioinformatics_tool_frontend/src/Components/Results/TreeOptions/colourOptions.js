import React from "react";

const ColourOptions = ({
    state,
    onChange,
    onToggle
}) => {

    return (
        <div className="tree-colour-accordion">
            <button
                type="button"
                className="tree-colour-toggle"
                onClick={onToggle}
            >
                Alter tree colours
                <span>
                    {state.showColourOptions ? "▲" : "▼"}
                </span>
            </button>

            {state.showColourOptions && (
                <div className="tree-colour-options">

                    <div className="tree-option">
                        <label htmlFor="branchColor">
                            Branches:
                        </label>

                        <input
                            id="branchColor"
                            name="branchColor"
                            type="color"
                            value={state.branchColor}
                            onChange={onChange}
                        />
                    </div>

                    <div className="tree-option">
                        <label htmlFor="labelColor">
                            Labels:
                        </label>

                        <input
                            id="labelColor"
                            name="labelColor"
                            type="color"
                            value={state.labelColor}
                            onChange={onChange}
                        />
                    </div>

                </div>
            )}

        </div>
    );
};

export default ColourOptions;