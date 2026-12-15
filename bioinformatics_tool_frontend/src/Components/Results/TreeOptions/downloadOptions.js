import React from "react";

const DownloadOptions = ({
    state,
    onChange,
    onToggle,
    onDownload
}) => {

    return (
        <div className="tree-download-accordion">

            <button
                type="button"
                className="tree-colour-toggle"
                onClick={onToggle}
            >
                Save Visualisation
                <span>
                    {state.showSaveOptions ? "▲" : "▼"}
                </span>
            </button>

            {state.showSaveOptions && (
                <div className="tree-download-options">

                    <div className="tree-option">
                        <label htmlFor="downloadFormat">
                            File type:
                        </label>

                        <select
                            id="downloadFormat"
                            name="downloadFormat"
                            value={state.downloadFormat}
                            onChange={onChange}
                        >
                            <option value="png">PNG</option>
                            <option value="svg">SVG</option>
                        </select>
                    </div>

                    <div className="tree-option">
                        <label htmlFor="includeBackground">
                            Include background:
                        </label>

                        <input
                            id="includeBackground"
                            name="includeBackground"
                            type="checkbox"
                            checked={state.includeBackground}
                            onChange={onChange}
                        />
                    </div>

                    <div className="tree-option tree-download-option">
                        <button
                            type="button"
                            className="tree-download-button"
                            onClick={onDownload}
                        >
                            Download {state.downloadFormat.toUpperCase()}
                        </button>
                    </div>

                </div>
            )}

        </div>
    );
};

export default DownloadOptions;