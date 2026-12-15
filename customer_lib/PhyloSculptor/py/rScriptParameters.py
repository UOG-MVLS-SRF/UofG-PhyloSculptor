#!/usr/bin/env python
# coding: utf-8

import sys
from pathlib import Path

# Read command-line arguments.
path = sys.argv[1]
rename_genomes = sys.argv[2]
working_directory = sys.argv[3]
grouping = sys.argv[4]
rename_genes = sys.argv[5]
genes_oi = sys.argv[6]
genomes_oi = sys.argv[7]

# Define input and output files.
input_file = Path(working_directory) / "generate_plot.r"
output_file = Path(path) / "newRscript.r"

# Replace command-line arguments with their supplied values.
with open(input_file, "r", encoding="utf-8") as source, \
     open(output_file, "w", encoding="utf-8") as destination:

    for line in source:

        line = line.replace('args[1],"', '"' + path)
        line = line.replace("args[2]", '"' + rename_genomes + '"')
        line = line.replace("args[3]", '"' + grouping + '"')
        line = line.replace("args[4]", '"' + rename_genes + '"')
        line = line.replace("args[5]", '"' + genes_oi + '"')
        line = line.replace("args[6]", '"' + genomes_oi + '"')

        destination.write(line)