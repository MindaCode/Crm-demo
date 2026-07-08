/**
 * Configuración de Next.js para Minda CRM.
 * - Imágenes remotas: se permite el bucket público de Supabase Storage
 *   para servir el logo White-Label de cada tenant.
 */
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;
