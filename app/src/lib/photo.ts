const MAX_SIDE = 1440;
const MAX_BYTES = 900 * 1024;

export type Photo = { blob: Blob; width: number; height: number };

/**
 * Reduce la foto antes de subirla. Al redibujarla se pierden sus datos ocultos,
 * incluido el lugar exacto donde se tomó.
 */
export async function preparePhoto(file: File, square?: number): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  // Con `square` recorta el centro, para fotos de perfil.
  const side = Math.min(bitmap.width, bitmap.height);
  const [width, height] = square ? [side, side] : [bitmap.width, bitmap.height];
  const scale = Math.min(1, (square ?? MAX_SIDE) / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    bitmap,
    (bitmap.width - width) / 2,
    (bitmap.height - height) / 2,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  for (const quality of [0.8, 0.6, 0.4]) {
    let blob = await encode('image/webp', quality);
    // Safari no crea WebP: entrega PNG.
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg', quality);
    if (blob && blob.size <= MAX_BYTES) {
      return { blob, width: canvas.width, height: canvas.height };
    }
  }
  throw new Error('La foto es demasiado pesada.');
}
