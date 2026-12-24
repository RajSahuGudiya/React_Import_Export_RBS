/** Clicks a temporary link. `filename` empty = the name the server sends. */
export function clickDownloadLink(href: string, filename = ''): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  clickDownloadLink(url, filename);
  // Let the browser start reading the blob before it is released
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
