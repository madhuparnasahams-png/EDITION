import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Edition',
    short_name: 'Edition',
    description: 'A newsstand for reading and publishing articles, audio and video.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f8f2',
    theme_color: '#f8f8f2',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
