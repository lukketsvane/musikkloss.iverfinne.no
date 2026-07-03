/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // the page HTML must never be served stale to returning visitors — hashed
  // /_next/static assets keep their own immutable caching, so only the
  // document pays the (tiny) cost
  async headers() {
    return [
      {
        source: "/",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
    ]
  },
}

export default nextConfig
