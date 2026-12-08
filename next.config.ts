import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF reads its fonts/art from disk at runtime; tracing can't see that, so ship them with the route.
  outputFileTracingIncludes: {
    "/api/reports/unidades/[id]/pdf": ["./assets/pdf/**"],
  },
};

export default nextConfig;
