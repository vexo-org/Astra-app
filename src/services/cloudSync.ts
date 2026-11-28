export async function exportToWebDAV(webdavUrl: string, json: string): Promise<void> {
  const response = await fetch(webdavUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: json,
  });
  if (!response.ok) {
    throw new Error(`WebDAV export failed: ${response.status}`);
  }
}

export async function importFromWebDAV(webdavUrl: string): Promise<string> {
  const response = await fetch(webdavUrl);
  if (!response.ok) {
    throw new Error(`WebDAV import failed: ${response.status}`);
  }
  return response.text();
}

export async function exportToGoogleDrive(): Promise<void> {
  throw new Error('Google Drive sync is not configured in this build.');
}

export async function importFromGoogleDrive(): Promise<string> {
  throw new Error('Google Drive sync is not configured in this build.');
}