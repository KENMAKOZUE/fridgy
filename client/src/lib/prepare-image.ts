import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

const MAX_SIDE = 1024;

// Уменьшает фото до 1024 px по длинной стороне и пересохраняет в JPEG.
// maxWidth/maxHeight уменьшают фото ещё при декодировании (экономия памяти на Android).
// Запасной вариант: если сборка не поддерживает maxWidth/maxHeight и фото осталось большим,
// уменьшаем его явно через resize — иначе распознавание идёт очень долго.
export async function prepareImageForUpload(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE });
  let image: ImageRef | null = null;
  try {
    image = await context.renderAsync();

    if (Math.max(image.width, image.height) > MAX_SIDE) {
      const resizeContext = ImageManipulator.manipulate(image).resize(
        image.width >= image.height ? { width: MAX_SIDE } : { height: MAX_SIDE }
      );
      try {
        const resized = await resizeContext.renderAsync();
        image.release();
        image = resized;
      } finally {
        resizeContext.release();
      }
    }

    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    if (__DEV__) {
      console.log(`prepareImageForUpload: ${result.width}x${result.height} -> ${result.uri}`);
    }
    return result.uri;
  } finally {
    image?.release();
    context.release();
  }
}