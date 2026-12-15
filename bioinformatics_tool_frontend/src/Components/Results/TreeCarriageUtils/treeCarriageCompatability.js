import { phylotree } from "phylotree";

//Matches Newick tree tips to carriage JSON rows by original genome ID.
export const checkTreeCarriageCompatibility = (newick, carriageData) => {

    const incompatible = reason => ({
        compatible: false,
        reason
    });

    if (!newick || !carriageData) {
        return incompatible("A Newick tree and gene-carriage JSON are both required.");
    }

    if (!Array.isArray(carriageData.genomes)) {
        return incompatible("The carriage JSON does not contain a genomes array.");
    }

    //Creates a lookup from original genome ID to matrix row index.
    const genomeRows = new Map();

    for (let index = 0; index < carriageData.genomes.length; index++) {

        const genome = carriageData.genomes[index];

        const id = typeof genome === "string"
            ? genome
            : genome?.id;

        if (typeof id !== "string" || !id.trim()) {
            return incompatible(
                `Genome at JSON row ${index + 1} has no valid ID.`
            );
        }

        if (genomeRows.has(id)) {
            return incompatible(
                `Duplicate genome ID in carriage JSON: ${id}`
            );
        }

        genomeRows.set(id, index);
    }

    try {
        const tree = new phylotree(newick);
        const tips = tree.getTips();

        if (!Array.isArray(tips) || tips.length === 0) {
            return incompatible("No tree tips could be extracted from the Newick file.");
        }

        const tipIds = tips.map(tip =>
            tip?.data?.originalName || tip?.data?.name
        );

        if (tipIds.some(id => typeof id !== "string" || !id.trim())) {
            return incompatible("The Newick tree contains an unnamed tip.");
        }

        if (new Set(tipIds).size !== tipIds.length) {
            return incompatible("The Newick tree contains duplicate tip IDs.");
        }

        //Every tree tip must exist in the carriage JSON.
        const missing = tipIds.filter(id => !genomeRows.has(id));

        if (missing.length > 0) {
            const examples = missing.slice(0, 5).join(", ");

            const remainder = missing.length > 5
                ? ` (and ${missing.length - 5} more)`
                : "";

            return incompatible(
                `Tree tips missing from carriage JSON: ${examples}${remainder}`
            );
        }

        //Preserves the tree tip order for the circular plot.
        const rowIndices = tipIds.map(id => genomeRows.get(id));

        return {
            compatible: true,
            tipIds,
            rowIndices
        };

    } catch (error) {
        return incompatible(
            `Could not parse the Newick tree: ${error.message}`
        );
    }
};