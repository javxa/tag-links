const SIZE = 256;

/** Whether an icon is an uploaded image rather than a link to one. */
export const isUploaded = (icon: string) => icon.startsWith('data:');

/** Turn an image file into a small square data: URL, cropped like the round icons show it. */
export async function readIcon(file: File): Promise<string> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
  } catch {
    throw new Error('that file isn’t an image the browser can read');
  } finally {
    URL.revokeObjectURL(image.src);
  }
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL('image/webp'); // Safari can't write WebP and gives a PNG instead
}
