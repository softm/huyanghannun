// Canonical data is maintained in huyanghannun-worker. Pin an immutable, verified revision.
// No deployment, R2 publication, shared credentials, or data-collection step is required.
export const config = {
  dataset: {
    manifestUrl: 'https://raw.githubusercontent.com/softm/huyanghannun-worker/fcfe751252837efd832f2843649c367bfd3fc669/data/manifest.json',
    version: 'b278086e94f883a74b815316fe95963e5cf64b27dccc0d7f66de1f2cd4e3c02c',
    count: 217
  },
  apiBase: '',
  naverMapKey: '', // Configure a service-specific public client key before production.
  previewTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' // development only
};
