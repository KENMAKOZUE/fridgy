import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_SIDE = 1024;

// Уменьшает фото до 1024 px по длинной стороне и пересохраняет в JPEG.
// Заодно превращает HEIC с iPhone в JPEG, который понимает сервер.
export async function prepareImageForUpload(uri: string): Promise<string> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = original;

  const image =
    Math.max(width, height) > MAX_SIDE
      ? await ImageManipulator.manipulate(original)
          .resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE })
          .renderAsync()
      : original;

  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return result.uri;
}
