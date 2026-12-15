import type { MetadataRoute } from 'next';

// Web app manifest (/manifest.webmanifest): name, colours and icons for "Add to Home Screen".
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Razi Perfumes',
    short_name: 'Razi',
    description: 'Luxury Arabian fragrances, delivered across the GCC.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F9F5EF',
    theme_color: '#120F0D',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
