import React from "react";

const BasicTreeOptions = ({ state, onChange }) => {
    return (
        <>
            <div className="tree-option">
                <label htmlFor="layout">Layout:</label>
                <select
                    id="layout"
                    name="layout"
                    value={state.layout}
                    onChange={onChange}
                >
                    <option value="circular">Radial</option>
                    <option value="left-to-right">Left to right</option>
                    <option value="right-to-left">Right to left</option>
                </select>
            </div>

            <div
                className="tree-option"
                data-tooltip="Use the branch lengths stored in the Newick file. When disabled, all branches are displayed with equal length."
            >
                <label htmlFor="scaling">Scale branches:</label>
                <input
                    id="scaling"
                    name="scaling"
                    type="checkbox"
                    checked={state.scaling}
                    onChange={onChange}
                />
            </div>

            <div
                className="tree-option"
                data-tooltip="Align all terminal isolates at the same endpoint to make labels easier to compare."
            >
                <label htmlFor="alignTips">Align tips:</label>
                <input
                    id="alignTips"
                    name="alignTips"
                    type="checkbox"
                    checked={state.alignTips}
                    onChange={onChange}
                />
            </div>

            <div
                className="tree-option"
                data-tooltip="Show or hide isolate names on the tree."
            >
                <label htmlFor="showLabels">Show labels:</label>
                <input
                    id="showLabels"
                    name="showLabels"
                    type="checkbox"
                    checked={state.showLabels}
                    onChange={onChange}
                />
            </div>

            <div className="tree-option">
                <label htmlFor="width">Tree width:</label>
                <input
                    id="width"
                    name="width"
                    type="number"
                    value={state.width === null ? "" : state.width}
                    placeholder="Auto"
                    onChange={onChange}
                />
            </div>

            <div className="tree-option">
                <label htmlFor="height">Tree height:</label>
                <input
                    id="height"
                    name="height"
                    type="number"
                    value={state.height === null ? "" : state.height}
                    placeholder="Auto"
                    onChange={onChange}
                />
            </div>
        </>
    );
};

export default BasicTreeOptions;