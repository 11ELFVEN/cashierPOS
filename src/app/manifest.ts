import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WNB Kasir',
    short_name: 'WNB Kasir',
    description: 'Sistem Manajemen Point of Sales Warung',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#EF3924',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/globe.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
      },
      {
        src: '/globe.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
      }
    ],
  }
}
