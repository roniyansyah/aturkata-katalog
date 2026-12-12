export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1280,
  quality = 0.8
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  // Non-image PDF files pass through as base64 DataURL without canvas compression
  if (file.type === "application/pdf") {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      mimeType: "application/pdf",
      sizeBytes: file.size,
    };
  }

  const imageBitmap = await createImageBitmap(file);
  const scale =
    imageBitmap.width > maxWidth ? maxWidth / imageBitmap.width : 1;
  const targetWidth = Math.round(imageBitmap.width * scale);
  const targetHeight = Math.round(imageBitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    const fallback = await readFileAsDataUrl(file);
    return {
      dataUrl: fallback,
      mimeType: file.type || "image/jpeg",
      sizeBytes: file.size,
    };
  }

  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);
  const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
  const approxBytes = Math.round((compressedDataUrl.length * 3) / 4);

  return {
    dataUrl: compressedDataUrl,
    mimeType: "image/jpeg",
    sizeBytes: approxBytes,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}
