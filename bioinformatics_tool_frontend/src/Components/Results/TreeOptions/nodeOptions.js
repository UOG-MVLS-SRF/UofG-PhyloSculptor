import React from "react";

// Shared controls for internal nodes and tips
const NodeSymbolControls = ({ type, state, onChange, onUpload }) => {

    const isInternal = type === "internal";

    const prefix = isInternal ? "internal" : "external";
    const capitalized = isInternal ? "Internal" : "External";

    // State property names
    const showKey = `show${capitalized}Nodes`;
    const shapeKey = `${prefix}NodeShape`;
    const sizeKey = `${prefix}NodeSize`;
    const colorKey = `${prefix}NodeColor`;
    const imageKey = `${prefix}NodeImage`;
    const backgroundKey = `${prefix}NodeWhiteBackground`;

    const uploadId = `${prefix}NodeUpload`;

    return (
        <div className={`tree-${prefix}-node-options`}>

            <div className="tree-option">
                <label htmlFor={showKey}>
                    {isInternal ? "Show nodes:" : "Show tip symbols:"}
                </label>

                <input
                    id={showKey}
                    name={showKey}
                    type="checkbox"
                    checked={state[showKey]}
                    onChange={onChange}
                />
            </div>

            <div className="tree-option">
                <label htmlFor={shapeKey}>Shape:</label>

                <select
                    id={shapeKey}
                    name={shapeKey}
                    value={state[shapeKey]}
                    onChange={onChange}
                >
                    <option value="circle">Circle</option>
                    <option value="square">Square</option>
                    <option value="triangle">Triangle</option>
                    <option value="diamond">Diamond</option>

                    <option
                        value="custom"
                        disabled={!state[imageKey]}
                    >
                        Custom symbol
                    </option>
                </select>
            </div>

            <div className="tree-option">
                <label htmlFor={sizeKey}>Size:</label>

                <input
                    id={sizeKey}
                    name={sizeKey}
                    type="number"
                    min="1"
                    max="30"
                    value={state[sizeKey]}
                    onChange={onChange}
                />
            </div>

            <div className="tree-option">
                <label htmlFor={colorKey}>Colour:</label>

                <input
                    id={colorKey}
                    name={colorKey}
                    type="color"
                    value={state[colorKey]}
                    onChange={onChange}
                />
            </div>

            <div className="tree-option tree-option-stacked">
                <label htmlFor={uploadId}>
                    Upload symbol:
                </label>

                <input
                    id={uploadId}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    onChange={e => onUpload(e, type)}
                />
            </div>

            {state[imageKey] &&
             state[shapeKey] === "custom" && (

                <div className="tree-option">
                    <label htmlFor={backgroundKey}>
                        Solid background:
                    </label>

                    <input
                        id={backgroundKey}
                        name={backgroundKey}
                        type="checkbox"
                        checked={state[backgroundKey]}
                        onChange={onChange}
                    />
                </div>

            )}

        </div>
    );
};


// Main node options accordion
const NodeOptions = ({
    state,
    onChange,
    onUpload,
    onToggleNode,
    onToggleInternal,
    onToggleExternal
}) => {

    return (
        <div className="tree-node-accordion">

            <button
                type="button"
                className="tree-colour-toggle"
                onClick={onToggleNode}
            >
                Alter nodes and tips
                <span>
                    {state.showNodeOptions ? "▲" : "▼"}
                </span>
            </button>

            {state.showNodeOptions && (
                <div className="tree-node-options">

                    <div className="tree-internal-node-accordion">

                        <button
                            type="button"
                            className="tree-sub-toggle"
                            onClick={onToggleInternal}
                        >
                            Internal nodes
                            <span>
                                {state.showInternalNodeOptions ? "▲" : "▼"}
                            </span>
                        </button>

                        {state.showInternalNodeOptions && (
                            <NodeSymbolControls
                                type="internal"
                                state={state}
                                onChange={onChange}
                                onUpload={onUpload}
                            />
                        )}

                    </div>

                    <div className="tree-external-node-accordion">

                        <button
                            type="button"
                            className="tree-sub-toggle"
                            onClick={onToggleExternal}
                        >
                            Tips
                            <span>
                                {state.showExternalNodeOptions ? "▲" : "▼"}
                            </span>
                        </button>

                        {state.showExternalNodeOptions && (
                            <NodeSymbolControls
                                type="external"
                                state={state}
                                onChange={onChange}
                                onUpload={onUpload}
                            />
                        )}

                    </div>

                </div>
            )}

        </div>
    );
};

export default NodeOptions;