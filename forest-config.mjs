// Canonical data is maintained in huyanghannun-worker. Pin an immutable, verified revision.
// No deployment, R2 publication, shared credentials, or data-collection step is required.
export const config = {
  dataset: {
    manifestUrl: 'https://raw.githubusercontent.com/softm/huyanghannun-worker/ec0718a19124d377a99c5f77874a9839313741d1/data/manifest.json',
    version: '9994bc109bf5c8feefd34d4fdc17be4544d1a65b1f0fee9b7da9e81a531dd00c',
    count: 217
  },
  apiBase: '',
  directionsUrl: 'https://juyuhannun-directions.softm.workers.dev/directions', // Existing shared Directions Worker; no client secret
  naverMapKey: '', // Development smoke runner injects only this service's public Client ID; never commit a Client Secret.
  previewTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' // development only
};
