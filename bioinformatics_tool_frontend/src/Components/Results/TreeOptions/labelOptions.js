import React from "react";

const LabelOptions = ({
    state,
    onChange,
    onToggle
}) => {

    return (
        <div className="tree-label-accordion">
            <button
                type="button"
                className="tree-colour-toggle"
                onClick={onToggle}
            >
                Alter tree labelling
                <span>
                    {state.showLabelOptions ? "▲" : "▼"}
                </span>
            </button>

            {state.showLabelOptions && (
                <div className="tree-label-options">

                    <div className="tree-option">
                        <label htmlFor="fontSize">
                            Label size:
                        </label>

                        <input
                            id="fontSize"
                            name="fontSize"
                            type="number"
                            min="8"
                            max="30"
                            value={state.fontSize}
                            onChange={onChange}
                        />
                    </div>

                    <div className="tree-option">
                        <label htmlFor="boldLabels">
                            Bold labels:
                        </label>

                        <input
                            id="boldLabels"
                            name="boldLabels"
                            type="checkbox"
                            checked={state.boldLabels}
                            onChange={onChange}
                        />
                    </div>

                    <div className="tree-option">
                        <label htmlFor="italicLabels">
                            Italic labels:
                        </label>

                        <input
                            id="italicLabels"
                            name="italicLabels"
                            type="checkbox"
                            checked={state.italicLabels}
                            onChange={onChange}
                        />
                    </div>

                </div>
            )}

        </div>
    );
};

export default LabelOptions;