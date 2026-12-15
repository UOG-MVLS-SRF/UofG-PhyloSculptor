// Processes uploaded node symbols
// Returns cropped PNG versions with transparent and white backgrounds

export const processNodeImage = file => {

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/svg+xml"
    ];

    if (!allowedTypes.includes(file.type)) {
        return Promise.reject(
            new Error("Please upload a PNG, JPG, WebP or SVG image.")
        );
    }

    if (file.size > 5 * 1024 * 1024) {
        return Promise.reject(
            new Error("Please upload an image smaller than 5 MB.")
        );
    }

    return new Promise((resolve, reject) => {

        const imageUrl = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            try {
                // Draw the original image onto a temporary canvas
                const sourceCanvas = document.createElement("canvas");

                const maxDimension = 1024;

                const scaleFactor = Math.min(
                    1,
                    maxDimension / Math.max(image.width, image.height)
                );

                sourceCanvas.width = Math.max(
                    1,
                    Math.round(image.width * scaleFactor)
                );

                sourceCanvas.height = Math.max(
                    1,
                    Math.round(image.height * scaleFactor)
                );

                const sourceContext = sourceCanvas.getContext("2d");

                if (!sourceContext) {
                    throw new Error("Could not create source canvas");
                }

                sourceContext.drawImage(
                    image,
                    0,
                    0,
                    sourceCanvas.width,
                    sourceCanvas.height
                );

                // Find the bounding box of visible pixels
                const { width, height } = sourceCanvas;

                const pixels = sourceContext.getImageData(
                    0, 0, width, height
                ).data;

                let minX = width;
                let minY = height;
                let maxX = -1;
                let maxY = -1;

                // Ignore transparent and near-white pixels
                for (let y = 0; y < height; y++) {
                    for (let x = 0; x < width; x++) {

                        const index = (y * width + x) * 4;

                        const r = pixels[index];
                        const g = pixels[index + 1];
                        const b = pixels[index + 2];
                        const a = pixels[index + 3];

                        const isTransparent = a < 10;

                        const isWhite =
                            r > 245 &&
                            g > 245 &&
                            b > 245;

                        if (!isTransparent && !isWhite) {
                            minX = Math.min(minX, x);
                            minY = Math.min(minY, y);
                            maxX = Math.max(maxX, x);
                            maxY = Math.max(maxY, y);
                        }
                    }
                }

                if (maxX < minX || maxY < minY) {
                    throw new Error("No visible symbol found in image");
                }

                // Calculate cropped dimensions
                const cropWidth = maxX - minX + 1;
                const cropHeight = maxY - minY + 1;

                // Create a transparent, cropped version
                const canvas = document.createElement("canvas");

                canvas.width = 256;
                canvas.height = 256;

                const context = canvas.getContext("2d");

                if (!context) {
                    throw new Error("Could not create output canvas");
                }

                const padding = 4;

                const scale = Math.min(
                    (canvas.width - padding * 2) / cropWidth,
                    (canvas.height - padding * 2) / cropHeight
                );

                const drawWidth = cropWidth * scale;
                const drawHeight = cropHeight * scale;

                const x = (canvas.width - drawWidth) / 2;
                const y = (canvas.height - drawHeight) / 2;

                context.drawImage(
                    sourceCanvas,
                    minX,
                    minY,
                    cropWidth,
                    cropHeight,
                    x,
                    y,
                    drawWidth,
                    drawHeight
                );

                const transparentImageData = canvas.toDataURL("image/png");

                // Create the white-background version
                const whiteCanvas = document.createElement("canvas");

                whiteCanvas.width = 256;
                whiteCanvas.height = 256;

                const whiteContext = whiteCanvas.getContext("2d");

                if (!whiteContext) {
                    throw new Error("Could not create background canvas");
                }

                // White background only within the cropped bounds
                whiteContext.fillStyle = "#ffffff";

                whiteContext.fillRect(
                    x,
                    y,
                    drawWidth,
                    drawHeight
                );

                // Draw the cropped symbol over the background
                whiteContext.drawImage(canvas, 0, 0);

                const whiteImageData = whiteCanvas.toDataURL("image/png");

                // Return both versions to TreeViewer
                resolve({
                    transparentImageData,
                    whiteImageData
                });

            } catch (error) {
                reject(error);

            } finally {
                URL.revokeObjectURL(imageUrl);
            }
        };

        image.onerror = () => {
            URL.revokeObjectURL(imageUrl);
            reject(new Error("Could not load the uploaded image."));
        };

        image.src = imageUrl;
    });
};