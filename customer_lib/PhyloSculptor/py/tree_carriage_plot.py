#Plots a radial phylogeny with concentric gene-carriage rings.


import argparse
import colorsys
import json
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
from matplotlib.patches import Patch, Wedge
from Bio import Phylo


def plot_tree_carriage(tree_file, carriage_file, output_dir):

    #Read phylogenetic tree and gene-carriage data
    tree = Phylo.read(str(tree_file), "newick")

    data = json.loads(
        Path(carriage_file).read_text(encoding="utf-8")
    )

    genomes = data["genomes"]
    genes = data["genes"]
    matrix = data["matrix"]

    tips = tree.get_terminals()

    if not tips or not genes:
        raise ValueError(
            "The tree must have tips and the carriage data must have genes."
        )

    if len(matrix) != len(genomes) or any(
        len(row) != len(genes) for row in matrix
    ):
        raise ValueError(
            "Gene-carriage matrix dimensions do not match "
            "its genome and gene lists."
        )

    #Match gene-carriage rows to tree tips using genome IDs
    tip_names = [tip.name for tip in tips]
    genome_ids = [genome["id"] for genome in genomes]

    if any(not name for name in tip_names) or (
        len(tip_names) != len(set(tip_names))
    ):
        raise ValueError(
            "Tree tip names must be present and unique."
        )

    if len(genome_ids) != len(set(genome_ids)):
        raise ValueError(
            "Gene-carriage genome IDs must be unique."
        )

    row_for_genome = {
        name: index
        for index, name in enumerate(genome_ids)
    }

    missing = sorted(
        set(tip_names) - set(row_for_genome)
    )

    if missing:
        raise ValueError(
            "Tree tip names missing from gene_carriage.json: "
            + ", ".join(missing)
        )

    extra = sorted(
        set(genome_ids) - set(tip_names)
    )

    if extra:
        print(
            "Note: carriage-only genomes not plotted: "
            + ", ".join(extra)
        )

    #Assign equally spaced angular positions to tree tips
    n_tips = len(tips)

    tip_theta = {
        tip: 2 * math.pi * index / n_tips
        for index, tip in enumerate(tips)
    }

    #Internal nodes use the average angle of their descendants
    theta = {
        clade: (
            sum(tip_theta[tip] for tip in clade.get_terminals())
            / len(clade.get_terminals())
        )
        for clade in tree.find_clades(order="preorder")
    }

    #Use equal branch lengths, matching PhyloSculptor's
    #circular cladogram rather than SNP-scaled branch lengths
    depths = tree.depths(unit_branch_lengths=True)

    max_internal_depth = max(
        (
            depths[clade]
            for clade in depths
            if not clade.is_terminal()
        ),
        default=0
    )

    radii = {
        clade: (
            1.0
            if clade.is_terminal()
            else depths[clade] / (max_internal_depth + 1)
        )
        for clade in depths
    }

    #Initialise figure
    fig = plt.figure(
        figsize=(16, 12),
        facecolor="white"
    )

    ax = fig.add_axes([
        0.045,
        0.20,
        0.91,
        0.78
    ])

    def coord(angle, radius):
        return (
            radius * math.cos(angle),
            radius * math.sin(angle)
        )

    #Draw the circular phylogenetic tree
    for parent in tree.find_clades(order="preorder"):

        if not parent.clades:
            continue

        child_angles = [
            theta[child]
            for child in parent.clades
        ]

        left = min(child_angles)
        right = max(child_angles)

        steps = max(
            3,
            int(80 * (right - left))
        )

        arc_angles = [
            left + (right - left) * index / steps
            for index in range(steps + 1)
        ]

        arc_xy = [
            coord(angle, radii[parent])
            for angle in arc_angles
        ]

        ax.plot(
            [point[0] for point in arc_xy],
            [point[1] for point in arc_xy],
            color="#424242",
            linewidth=0.85,
            zorder=2
        )

        for child in parent.clades:

            start = coord(
                theta[child],
                radii[parent]
            )

            end = coord(
                theta[child],
                radii[child]
            )

            ax.plot(
                [start[0], end[0]],
                [start[1], end[1]],
                color="#424242",
                linewidth=0.85,
                zorder=2
            )

    #Configure gene-carriage rings
    ring_start = 1.07
    ring_total = 0.65
    ring_width = ring_total / len(genes)

    cell_angle = 360 / n_tips * 0.98

    #Match colours used in the standalone Python heatmap
    colours = [
        colorsys.hsv_to_rgb(
            (index * 0.61803398875) % 1.0,
            0.65,
            0.85
        )
        for index in range(len(genes))
    ]

    absent_colour ="#777777"

    #Draw each genome's gene-carriage segments
    for tip in tips:

        angle = math.degrees(tip_theta[tip])

        row = matrix[
            row_for_genome[tip.name]
        ]

        for gene_index, present in enumerate(row):

            outer_radius = (
                ring_start
                + (gene_index + 1) * ring_width
            )

            ax.add_patch(
                Wedge(
                    (0, 0),
                    outer_radius,
                    angle - cell_angle / 2,
                    angle + cell_angle / 2,
                    width=ring_width * 0.96,
                    facecolor=(
                        colours[gene_index]
                        if present
                        else absent_colour
                    ),
                    edgecolor="white",
                    linewidth=0.2
                )
            )

        #Place genome labels outside the outermost ring
        label_radius = (
            ring_start + ring_total + 0.08
        )

        x, y = coord(
            tip_theta[tip],
            label_radius
        )

        if angle <= 90 or angle >= 270:
            rotation = angle
            alignment = "left"
        else:
            rotation = angle + 180
            alignment = "right"

        ax.text(
            x,
            y,
            tip.name,
            rotation=rotation,
            ha=alignment,
            va="center",
            rotation_mode="anchor",
            fontsize=7 if n_tips <= 60 else 5.5
        )

    #Remove standard axes
    ax.set_aspect("equal")

    ax.set_xlim(-2.25, 2.25)
    ax.set_ylim(-2.25, 2.25)

    ax.axis("off")

    # Create a numbered legend corresponding to ring positions.
    # Ring 01 is innermost; higher numbers move outwards.
    legend_handles = [
        Patch(
            facecolor=colours[index],
            label=f"{index + 1:02d}  {gene['label']}"
        )
        for index, gene in enumerate(genes)
    ]

    legend_handles.append(
        Patch(
            facecolor=absent_colour,
            label="No BLAST match"
        )
    )

    fig.legend(
        handles=legend_handles,
        loc="lower center",
        ncol=5,
        bbox_to_anchor=(0.5, 0.012),
        frameon=False,
        fontsize=9,
        title="Gene carriage - numbered inner to outer)",
        title_fontsize=11,
        columnspacing=1.8,
        handletextpad=0.6
    )

    #Save both output formats
    output_dir = Path(output_dir)
    output_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    png_path = output_dir / "tree_with_carriage.png"
    pdf_path = output_dir / "tree_with_carriage.PDF"

    fig.savefig(
        png_path,
        dpi=240,
        bbox_inches="tight",
        facecolor="white"
    )

    fig.savefig(
        pdf_path,
        bbox_inches="tight",
        facecolor="white"
    )

    plt.close(fig)

    print(
        f"Saved {png_path} and {pdf_path} "
        f"({len(tips)} tips, {len(genes)} genes)"
    )


def main():

    parser = argparse.ArgumentParser(
        description=__doc__
    )

    parser.add_argument(
        "tree_file",
        type=Path
    )

    parser.add_argument(
        "carriage_file",
        type=Path
    )

    parser.add_argument(
        "output_dir",
        type=Path
    )

    args = parser.parse_args()

    plot_tree_carriage(
        args.tree_file,
        args.carriage_file,
        args.output_dir
    )

if __name__ == "__main__":
    main()