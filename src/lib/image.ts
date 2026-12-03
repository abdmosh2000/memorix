/**
 * Shrinks a photo in the browser before upload: max 1800px on the long edge, JPEG.
 * Phone photos are often 5-12 MB; this keeps uploads quick on wedding venue wifi.
 */
export async function shrinkImage(file: File, maxEdge = 1800, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file');

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process photos');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not process the photo'))),
      'image/jpeg',
      quality,
    );
  });
}
