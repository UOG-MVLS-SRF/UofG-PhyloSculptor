// Creates a fresh copy of the tree's default state
export const createDefaultTreeState = () => ({

    // Basic tree options
    layout: "circular",
    scaling: false,
    alignTips: true,
    showLabels: true,
    boldLabels: false,
    italicLabels: false,
    fontSize: 14,
    width: null,
    height: null,
    zoomLevel: 1.1,

    // Dropdown accordion options
    showColourOptions: false,
    showHighlightOptions: false,
    showCladeOptions: false,
    showLabelOptions: false,
    showSaveOptions: true,
    downloadFormat: "png",
    includeBackground: true,

    // General colouring
    branchColor: "#000000",
    labelColor: "#000000",

    // Isolate highlighting
    selectedIsolate: "",
    highlightColor: "#d62728",
    highlightedIsolates: {},
    isolateNames: [],

    // Clade highlighting
    selectedClade: "",
    cladeColor: "#2ca02c",
    highlightedClades: {},
    cladeOptions: [],

    // Isolate renaming
    showRenameOptions: false,
    selectedRenameIsolate: "",
    renameValue: "",
    isolateRenames: {},

    // Node accordion options
    showNodeOptions: false,
    showInternalNodeOptions: false,
    showExternalNodeOptions: false,

    // Internal nodes
    showInternalNodes: true,
    internalNodeShape: "circle",
    internalNodeSize: 3,
    internalNodeColor: "#000000",
    internalNodeWhiteBackground: false,

    // External nodes
    showExternalNodes: false,
    externalNodeShape: "circle",
    externalNodeSize: 3,
    externalNodeColor: "#000000",
    externalNodeWhiteBackground: false,

    // Custom node images
    internalNodeImage: null,
    externalNodeImage: null,
    internalNodeImageWhite: null,
    externalNodeImageWhite: null

});


// Settings that the existing Reset tree button preserves
const PRESERVED_ON_RESET = [
    "layout",
    "zoomLevel",
    "showLabelOptions",
    "showSaveOptions",
    "downloadFormat",
    "includeBackground",
    "isolateNames",
    "cladeOptions",
    "showInternalNodeOptions",
    "showExternalNodeOptions"
];


// Returns the default values for resettable settings only
export const createResetTreeState = () => {

    const defaults = createDefaultTreeState();

    PRESERVED_ON_RESET.forEach(key => {
        delete defaults[key];
    });

    return defaults;
};