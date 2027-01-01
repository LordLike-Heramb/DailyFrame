import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import * as FileSystem from 'expo-file-system/legacy';

// The app can only see its own hidden Drive folder, never the person's other files.
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3/files';
const KEEP = 3;

export interface DriveFile {
  id: string;
  name: string;
  createdTime: string;
}

GoogleSignin.configure({ scopes: [SCOPE] });

export async function connectDrive(): Promise<string | null> {
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  return isSuccessResponse(response) ? response.data.user.email : null;
}

export function connectedEmail(): string | null {
  return GoogleSignin.getCurrentUser()?.user.email ?? null;
}

export async function restoreSession(): Promise<string | null> {
  if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signInSilently();
  return connectedEmail();
}

export async function disconnectDrive(): Promise<void> {
  await GoogleSignin.signOut();
}

async function authorised(url: string, init: RequestInit = {}): Promise<Response> {
  const { accessToken } = await GoogleSignin.getTokens();
  const response = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    if (response.status === 401) await GoogleSignin.clearCachedAccessToken(accessToken);
    throw new Error(`Google Drive request failed (${response.status}). Please try again.`);
  }
  return response;
}

/** Newest first. */
export async function listDriveBackups(): Promise<DriveFile[]> {
  const query = 'spaces=appDataFolder&orderBy=createdTime desc&fields=files(id,name,createdTime)';
  const response = await authorised(`${API}?${encodeURI(query)}`);
  return ((await response.json()) as { files: DriveFile[] }).files;
}

export async function uploadBackup(fileUri: string, name: string): Promise<void> {
  const start = await authorised(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, parents: ['appDataFolder'] }),
    },
  );
  const session = start.headers.get('location');
  if (!session) throw new Error('Google Drive did not start the upload.');

  // Streams from disk, so large backups are not loaded into memory.
  const result = await FileSystem.uploadAsync(session, fileUri, {
    httpMethod: 'PUT',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
  });
  if (result.status >= 300) throw new Error(`Upload failed (${result.status}).`);

  // Old copies are removed only after the new one is safely uploaded.
  for (const old of (await listDriveBackups()).slice(KEEP)) {
    await authorised(`${API}/${old.id}`, { method: 'DELETE' });
  }
}

export async function downloadBackup(id: string): Promise<string> {
  const { accessToken } = await GoogleSignin.getTokens();
  const target = `${FileSystem.cacheDirectory}drive-restore.dfbackup`;
  const result = await FileSystem.downloadAsync(`${API}/${id}?alt=media`, target, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (result.status >= 300) throw new Error(`Download failed (${result.status}).`);
  return result.uri;
}
