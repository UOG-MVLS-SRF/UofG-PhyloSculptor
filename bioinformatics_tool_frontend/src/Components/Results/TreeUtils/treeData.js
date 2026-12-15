import { phylotree } from "phylotree";

// Creates a stable clade ID using original isolate names
export const getCladeId = node => {
    return node.descendants()
        .filter(descendant => !descendant.children)
        .map(descendant =>
            descendant.data?.originalName || descendant.data?.name
        )
        .filter(Boolean)
        .sort()
        .join("|");
};

// Creates the tree and extracts isolate/clade information
export const prepareTreeData = (
    newick,
    { layout, scaling, isolateRenames }
) => {

    // Parse the Newick data
    const tree = new phylotree(newick);

    // Preserve original isolate names before shortening radial labels
    if (layout === "circular") {
        tree.getTips().forEach(tip => {
            tip.data.originalName = tip.data.name;

            if (tip.data.name.length > 20) {
                tip.data.name = `${tip.data.name.slice(0, 17)}...`;
            }
        });
    }

    // Collect original isolate names
    const isolateNames = [];

    tree.links.forEach(link => {
        if (
            link.target &&
            !link.target.children &&
            link.target.data &&
            link.target.data.name
        ) {
            const node = link.target;

            const originalName =
                node?.data?.originalName ||
                node?.data?.name ||
                "";

            isolateNames.push(originalName);
        }
    });

    isolateNames.sort();

    // Use equal branch lengths when scaling is disabled
    if (!scaling) {
        tree.setBranchLength(() => 1);
    }

    // Find internal nodes that can represent clades
    const internalNodes = tree.nodes.descendants().filter(node => {
        return node.children && node.children.length > 0 && node.parent;
    });

    // Generate the available clade options
    const cladeOptions = internalNodes.map(node => {

        const descendants = node.descendants()
            .filter(descendant => !descendant.children)
            .map(descendant => descendant.data && descendant.data.name)
            .filter(Boolean);

        const tips = [...descendants].sort();

        // Clade ID is derived from descendant tip names
        const id = getCladeId(node);

        // Use renamed isolate labels where available
        const getDisplayName = isolateName => {
            return isolateRenames[isolateName] || isolateName;
        };

        const firstDescendant = getDisplayName(descendants[0]);

        const furthestDescendant = getDisplayName(
            descendants[descendants.length - 1]
        );

        const isRootClade = node.parent && !node.parent.parent;

        return {
            id,
            label: isRootClade
                ? `Root → ${furthestDescendant} (${descendants.length} isolates)`
                : `${firstDescendant} → ${furthestDescendant} (${descendants.length} isolates)`,
            tips
        };
    });

    // Return the data required by TreeViewer
    return {
        tree,
        isolateNames,
        internalNodes,
        cladeOptions
    };
};