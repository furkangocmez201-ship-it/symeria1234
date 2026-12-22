/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Lint hataları derlemeyi durdurur; uyarılar bilgilendirme amaçlıdır.
    ignoreDuringBuilds: false,
  },
  images: { unoptimized: true },
};

module.exports = nextConfig;
