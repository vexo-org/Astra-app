export async function showDownloadNotification(title: string, body: string): Promise<void> {
  console.log(`[Download] ${title}: ${body}`);
}

export async function cancelDownloadNotification(): Promise<void> {
  console.log('[Download] notification cancelled');
}