import React, { useState } from "react";
import "./GeneCarriageViewer.css";
import { downloadCarriageFigure } from "./HeatmapUtils/heatmapExport";
const ABSENT_COLOUR = "#777777";

//Match the HSV colours used by the Python heatmap scripts.
//The gene index determines its colour, so filtering doesn't change colours.
const getGeneColour = index => {
    const h = (index * 0.61803398875) % 1;
    const s = 0.65;
    const v = 0.85;

    const i = Math.floor(h * 6);
    const f = h * 6 - i;

    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    const combinations = [
        [v, t, p],
        [q, v, p],
        [p, v, t],
        [p, q, v],
        [t, p, v],
        [v, p, q]
    ];

    const [r, g, b] = combinations[i % 6]
        .map(value => Math.round(value * 255));

    //Colours returned as hexadecimal representation
    return "#" + [r, g, b]
        .map(value => value.toString(16).padStart(2, "0"))
        .join("");
};

//JSON identifiers contain { id, label } objects.
const getLabel = item => {
    if (typeof item === "string") {
        return item;
    }

    return item?.label || item?.id || "";
};

const getGenomeId = genome => {
    return typeof genome === "string"
        ? genome
        : genome.id;
};

const getGeneId = gene => {
    return typeof gene === "string"
        ? gene
        : gene.id;
};

const matchesSearch = (item, search) => {
    const query = search.trim().toLowerCase();

    const label = String(getLabel(item)).toLowerCase();
    const id = typeof item === "object"
        ? String(item?.id || "").toLowerCase()
        : label;

    return label.includes(query) || id.includes(query);
};

function GeneCarriageViewer({
    data,
    genomeRenames,
    onGenomeRename,
    onResetGenomeRenames,
    geneColours,
    onGeneColourChange,
    onResetGeneColours
}) {

    const [genomeSearch, setGenomeSearch] = useState("");
    const [geneSearch, setGeneSearch] = useState("");
    const [selectedCell, setSelectedCell] = useState(null);
    const [exportFormat, setExportFormat] = useState("png");
    const [exportScope, setExportScope] = useState("filtered");

    if (!data) {
        return <p>No gene-carriage data available.</p>;
    }

    const { genomes, genes, matrix } = data;

    // Use a user-selected colour where available;
    // otherwise use the existing default palette.
    const getCurrentGeneColour = (gene, index) => {
        return geneColours[getGeneId(gene)] ?? getGeneColour(index);
    };

    const absentColour = geneColours["__absent__"] ?? ABSENT_COLOUR;

    const visibleGenomes = genomes
        .map((genome, index) => ({ genome, index }))
        .filter(({ genome, index }) => {

            const originalMatches = matchesSearch(
                genome,
                genomeSearch
            );

            const renamedMatches = (
                genomeRenames[getGenomeId(genome)] ?? ""
            ).toLowerCase().includes(
                genomeSearch.trim().toLowerCase()
            );

            return originalMatches || renamedMatches;

        });

    const visibleGenes = genes
        .map((gene, index) => ({ gene, index }))
        .filter(({ gene }) => matchesSearch(gene, geneSearch));

    return (
        <div className="carriage-viewer">

            <h3>Interactive Gene-Carriage Heatmap</h3>

            <div className="carriage-controls">

                <label>
                    Search genomes
                    <input
                        type="search"
                        value={genomeSearch}
                        onChange={e => setGenomeSearch(e.target.value)}
                        placeholder="Genome name..."
                    />
                </label>

                <label>
                    Search genes
                    <input
                        type="search"
                        value={geneSearch}
                        onChange={e => setGeneSearch(e.target.value)}
                        placeholder="Gene name..."
                    />
                </label>

                <button
                    type="button"
                    className="carriage-reset-button"
                    onClick={onResetGenomeRenames}
                    disabled={Object.keys(genomeRenames).length === 0}
                >
                    Restore original names
                </button>

                <div className="carriage-export-controls">
                    <select
                        value={exportFormat}
                        onChange={e => setExportFormat(e.target.value)}
                        aria-label="Heatmap export format"
                    >
                        <option value="png">PNG</option>
                        <option value="svg">SVG</option>
                    </select>

                    <select
                        value={exportScope}
                        onChange={e => setExportScope(e.target.value)}
                        aria-label="Export scope"
                    >
                        <option value="filtered">Current filtered view</option>
                        <option value="all">Complete dataset</option>
                    </select>

                    <button
                        type="button"
                        onClick={() => {

                            const genomeRows = exportScope === "all"
                                ? genomes.map((genome, index) => ({ genome, index }))
                                : visibleGenomes;

                            const geneColumns = exportScope === "all"
                                ? genes.map((gene, index) => ({ gene, index }))
                                : visibleGenes;

                            downloadCarriageFigure({
                                data,
                                genomeRows,
                                geneColumns,
                                genomeRenames,
                                absentColour,
                                getCurrentGeneColour,
                                format: exportFormat
                            }).catch(error => {
                                console.error("Heatmap export failed:", error);
                            });

                        }}
                        disabled={
                            exportScope === "filtered" &&
                            (
                                visibleGenomes.length === 0 ||
                                visibleGenes.length === 0
                            )
                        }
                    >
                        Export heatmap
                    </button>

                </div>

            </div>

            <div className="carriage-info">
                <span>
                    Showing {visibleGenomes.length} of {genomes.length} genomes
                    {" × "}
                    {visibleGenes.length} of {genes.length} genes
                </span>
            </div>

            <div className="carriage-layout">
            <section
                className="carriage-key"
                aria-label="Gene-carriage colour key"
            >
                <div className="carriage-key-heading">

                    <div>
                        <strong>Gene colour key</strong>
                        <p>Click a colour to change it.</p>
                    </div>

                    <button
                        type="button"
                        className="carriage-key-reset"
                        onClick={onResetGeneColours}
                        disabled={
                            Object.keys(geneColours).length === 0 &&
                            absentColour === ABSENT_COLOUR
                        }
                    >
                        Restore default colours
                    </button>

                </div>

                <label className="carriage-key-absence">
                    <input
                        type="color"
                        className="carriage-gene-colour"
                        value={absentColour}
                        onChange={e =>
                            onGeneColourChange("__absent__", e.target.value)
                        }
                        title="Change the absence colour"
                        aria-label="Colour for genes without a qualifying BLAST match"
                    />

                    <span>Gene absent (no qualifying BLAST match)</span>
                </label>

                <div className="carriage-key-grid">

                    {visibleGenes.map(({ gene, index }) => (

                        <label
                            key={getGeneId(gene)}
                            className="carriage-key-item"
                        >

                            <input
                                type="color"
                                className="carriage-gene-colour"
                                value={getCurrentGeneColour(gene, index)}
                                onChange={e =>
                                    onGeneColourChange(
                                        getGeneId(gene),
                                        e.target.value
                                    )
                                }
                                title={`Change colour for ${getLabel(gene)}`}
                                aria-label={`Colour for ${getLabel(gene)}`}
                            />

                            <span>{getLabel(gene)}</span>

                        </label>

                    ))}

                </div>

            </section>

            {visibleGenomes.length === 0 || visibleGenes.length === 0 ? (

                <p>No genomes or genes match your search.</p>

            ) : (

                <div className="carriage-scroll">

                    <table className="carriage-matrix">

                        <thead>
                            <tr>

                                <th className="carriage-corner" scope="col">
                                    Genome / Gene
                                </th>

                                {visibleGenes.map(({ gene, index }) => (

                                    <th
                                        key={`gene-${index}`}
                                        className="carriage-gene-header"
                                        scope="col"
                                        title={getLabel(gene)}
                                    >
                                        <span>
                                            {getLabel(gene)}
                                        </span>
                                    </th>

                                ))}

                            </tr>
                        </thead>

                        <tbody>

                            {visibleGenomes.map(({ genome, index: genomeIndex }) => (

                                <tr key={`genome-${genomeIndex}`}>

                                    <th
                                        scope="row"
                                        className="carriage-genome-header"
                                    >
                                        <input
                                            type="text"
                                            className="carriage-genome-input"
                                            value={
                                                genomeRenames[getGenomeId(genome)] ??
                                                getLabel(genome)
                                            }
                                            onChange={e =>
                                                onGenomeRename(
                                                    getGenomeId(genome),
                                                    e.target.value
                                                )
                                            }
                                            title={`Original genome: ${getLabel(genome)}`}
                                            aria-label={`Display name for ${getLabel(genome)}`}
                                        />
                                    </th>

                                    {visibleGenes.map(({ gene, index: geneIndex }) => {

                                        const present = matrix[genomeIndex][geneIndex] === 1;

                                        const genomeName =
                                            genomeRenames[getGenomeId(genome)] ??
                                            getLabel(genome);
                                        const geneName = getLabel(gene);

                                        const status = present
                                            ? "Qualifying BLAST match detected"
                                            : "No qualifying BLAST match";

                                        const description =
                                            `${genomeName} | ${geneName}: ${status}`;

                                        return (

                                            <td key={`cell-${geneIndex}`}>

                                                <button
                                                    type="button"
                                                    className={`carriage-cell ${
                                                        selectedCell?.genomeIndex === genomeIndex &&
                                                        selectedCell?.geneIndex === geneIndex
                                                            ? "carriage-cell-selected"
                                                            : ""
                                                    }`}
                                                    style={{
                                                        backgroundColor: present
                                                            ? getCurrentGeneColour(gene, geneIndex)
                                                            : absentColour
                                                    }}
                                                    title={description}
                                                    aria-label={description}
                                                    onClick={() => setSelectedCell({
                                                        genomeIndex,
                                                        geneIndex,
                                                        genomeId: getGenomeId(genome),
                                                        genome: genomeName,
                                                        gene: geneName,
                                                        present
                                                    })}
                                                />

                                            </td>

                                        );
                                    })}

                                </tr>

                            ))}

                        </tbody>

                    </table>

                </div>
            )}
            </div>

            {selectedCell && (

                <div className="carriage-selection" role="status">

                    <strong>Selected cell</strong>

                    <p>
                        <strong>Genome:</strong>{" "}
                        {genomeRenames[selectedCell.genomeId] ?? selectedCell.genome}
                        <br />
                        <strong>Gene:</strong> {selectedCell.gene}
                        <br />
                        <strong>Result:</strong>{" "}
                        {selectedCell.present
                            ? "Gene detected in genome by BLAST"
                            : "No BLAST match"
                        }
                    </p>

                </div>

            )}

        </div>
    );
}

export default GeneCarriageViewer;