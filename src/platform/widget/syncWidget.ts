import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';

// Null on builds without the widget module, so the app still runs.
const native = requireOptionalNativeModule<{ refresh(): void }>('DailyframeWidget');

/** Copies today's photo to where the home screen widget reads it. */
export async function syncWidget(today: string, uri: string | null): Promise<void> {
  if (!native) return;
  const folder = new Directory(Paths.document, 'widget');
  if (folder.exists) folder.delete();
  folder.create();
  if (uri) await new File(uri).copy(new File(folder, `${today}.jpg`));
  native.refresh();
}
