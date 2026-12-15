#Generate gene-carriage heatmaps from PhyloSculptor BLAST results.

import argparse
import colorsys
import csv
import json

from pathlib import Path

# Allow plotting inside Docker without an X11 display
import matplotlib
matplotlib.use("Agg")

import matplotlib.pyplot as plt

def get_args():
    parser = argparse.ArgumentParser(
        description="Generate gene-carriage heatmaps"
    )

    parser.add_argument(
        "output_dir",
        type=Path,
        help=(
            "Directory containing geneMatches.txt, "
            "genesOI.txt and listGenomes.txt"
        )
    )

    parser.add_argument(
        "--heatmap-genomes",
        type=Path,
        help="Optional file listing genomes selected for the standalone heatmap"
    )
    
    parser.add_argument(
        "--no-images",
        action="store_true",
        help="Generate JSON and CSV without producing PNG or PDF figures"
    )

    parser.add_argument(
        "--reference-id",
        type=str,
        help="Screened genome ID corresponding to Snippy-core's Reference"
    )
    return parser.parse_args()

#Reads genome or gene identifiers.
#Preserves input order and removes duplicates.
def read_identifiers(path):

    if not path.is_file():
        raise FileNotFoundError(f"Missing input: {path}")

    values = []
    seen = set()

    with path.open(encoding="utf-8") as handle:
        for line in handle:
            parts = line.split()

            if parts and parts[0] not in seen:
                values.append(parts[0])
                seen.add(parts[0])

    if not values:
        raise ValueError(f"No identifiers found in {path}")

    return values

#Reads geneMatches.txt, format gene<TAB>genome
#Duplicate matches are counted only once.
def read_matches(path):
    if not path.is_file():
        raise FileNotFoundError(f"Missing input: {path}")

    matches = set()

    with path.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):

            if not line.strip():
                continue

            parts = line.rstrip("\r\n").split("\t")

            if len(parts) != 2 or not all(
                part.strip() for part in parts
            ):
                raise ValueError(
                    f"Invalid gene match at {path}:{line_number}; "
                    "expected gene<TAB>genome"
                )

            gene, genome = (
                part.strip() for part in parts
            )

            matches.add((genome, gene))

    return matches

#Creates a genome-by-gene presence/absence matrix.
def build_matrix(genomes, genes, matches):
    unknown_genomes = sorted(
        {genome for genome, _ in matches} - set(genomes)
    )

    unknown_genes = sorted(
        {gene for _, gene in matches} - set(genes)
    )

    if unknown_genomes or unknown_genes:
        raise ValueError(
            "Gene-match IDs not present in input lists. "
            f"Unknown genomes: {unknown_genomes[:5]}; "
            f"unknown genes: {unknown_genes[:5]}"
        )

    return [
        [
            int((genome, gene) in matches)
            for gene in genes
        ]
        for genome in genomes
    ]

#Exports the presence/absence matrix as JSON and CSV.
def save_data(folder, genomes, genes, matrix, tree_genomes, heatmap_genomes):
    data = {
        "genomes": [
            {
                "id": genome,
                "label": genome
            }
            for genome in genomes
        ],
        "genes": [
            {
                "id": gene,
                "label": gene
            }
            for gene in genes
        ],
        "matrix": matrix,
        "tree_genomes": tree_genomes,
        "heatmap_genomes": heatmap_genomes
    }

    # JSON for interactive visualisations
    json_path = folder / "PhyloSculptor_gene_carriage.json"

    json_path.write_text(
        json.dumps(
            data,
            indent=2,
            ensure_ascii=False
        ) + "\n",
        encoding="utf-8"
    )

    # CSV for analysis in Python, R, Excel, etc.
    csv_path = folder / "gene_carriage.csv"

    with csv_path.open(
        "w",
        newline="",
        encoding="utf-8"
    ) as handle:

        writer = csv.writer(handle)

        writer.writerow(["label", *genes])

        for genome, row in zip(genomes, matrix):
            writer.writerow([genome, *row])

#Generate PNG and PDF heatmaps using Matplotlib.
def save_heatmap(folder, genomes, genes, matrix):

    #Gives each gene a consistent colour throughout the plot
    gene_colours = [
        colorsys.hsv_to_rgb(
            (index * 0.61803398875) % 1.0,
            0.65,
            0.85
        )
        for index in range(len(genes))
    ]

    #Grey indicates no detected match
    absent_colour = (0.93, 0.93, 0.93)

    #Construct RGB colour values for every cell
    pixels = [
        [
            gene_colours[j] if found else absent_colour
            for j, found in enumerate(row)
        ]
        for row in matrix
    ]

    #Scale figure dimensions with the dataset
    figure_width = max(
        9,
        min(24, len(genes) * 0.55 + 5)
    )

    figure_height = max(
        6,
        min(30, len(genomes) * 0.34 + 2)
    )

    fig, ax = plt.subplots(
        figsize=(figure_width, figure_height)
    )

    ax.imshow(
        pixels,
        aspect="auto",
        interpolation="none"
    )

    #Gene names along the horizontal axis
    ax.set_xticks(
        range(len(genes)),
        labels=genes,
        rotation=90,
        fontsize=9
    )

    #Genome names along the vertical axis
    ax.set_yticks(
        range(len(genomes)),
        labels=genomes,
        fontsize=8
    )

    #White lines between heatmap cells
    ax.set_xticks(
        [i - 0.5 for i in range(1, len(genes))],
        minor=True
    )

    ax.set_yticks(
        [i - 0.5 for i in range(1, len(genomes))],
        minor=True
    )

    ax.grid(
        which="minor",
        color="white",
        linewidth=0.8
    )

    ax.tick_params(
        which="minor",
        bottom=False,
        left=False
    )

    ax.tick_params(
        which="major",
        length=0
    )

    ax.set_xlabel("Genes of interest")
    ax.set_ylabel("Genomes")

    ax.set_title(
        "Gene carriage (BLAST matches)",
        pad=12
    )

    fig.tight_layout()

    #Save high-resolution PNG
    fig.savefig(
        folder / "heatmap_carriage.png",
        dpi=300,
        bbox_inches="tight"
    )

    #Save vector PDF
    fig.savefig(
        folder / "heatmap_carriage.PDF",
        bbox_inches="tight"
    )

    plt.close(fig)


def main():

    args = get_args()

    folder = args.output_dir

    # Genomes used to build the phylogenetic tree
    tree_genomes = read_identifiers(
        folder / "listGenomes.txt"
    )

    # Genomes explicitly selected for the standalone heatmap
    heatmap_genomes = []

    if args.heatmap_genomes:
        heatmap_genomes = read_identifiers(
            args.heatmap_genomes
        )

    # Include both groups, without duplicating genome IDs
    genomes = list(dict.fromkeys(
        tree_genomes + heatmap_genomes
    ))

    genes = read_identifiers(
        folder / "genesOI.txt"
    )

    matches = read_matches(
        folder / "geneMatches.txt"
    )

    # Generate complete presence/absence matrix
    matrix = build_matrix(
        genomes,
        genes,
        matches
    )

    # Snippy-core adds a tip called "Reference" to its alignment.
    # Give it the same carriage results as the reference genome
    # that was already screened with BLAST.
    if args.reference_id:

        if args.reference_id not in genomes:
            raise ValueError(
                f"Reference genome not found in carriage data: "
                f"{args.reference_id}"
            )

        if "Reference" in genomes:
            raise ValueError(
                "A genome named 'Reference' already exists"
            )

        reference_index = genomes.index(args.reference_id)

        # Rename the existing reference row instead of duplicating it.
        genomes[reference_index] = "Reference"

        # Keep the JSON metadata consistent.
        tree_genomes = [
            "Reference" if genome == args.reference_id else genome
            for genome in tree_genomes
        ]

        heatmap_genomes = [
            "Reference" if genome == args.reference_id else genome
            for genome in heatmap_genomes
        ]

        # Include the alias in the tree-genome metadata.
        tree_genomes.append("Reference")

    # Export reusable data
    save_data(
        folder,
        genomes,
        genes,
        matrix,
        tree_genomes,
        heatmap_genomes
    )

    if not args.no_images:
        # Generate heatmap images
        save_heatmap(
            folder,
            genomes,
            genes,
            matrix
        )

    print(
        f"Gene-carriage heatmap: "
        f"{len(genomes)} genomes, "
        f"{len(genes)} genes, "
        f"{len(matches)} unique positive matches"
    )

    print(f"Outputs saved in {folder}")


if __name__ == "__main__":
    main()