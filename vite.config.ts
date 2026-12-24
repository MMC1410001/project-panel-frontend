import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '');
  
  return {
    server: {
      host: "::",
      port: 8070,
      proxy: {
        "/api": {
          target: env.VITE_API_BASE_URL || "https://api.example.com",
          changeOrigin: true,
          secure: false, // Set to false to allow HTTP redirects from HTTPS
          rewrite: (path) => {
            // Remove /api prefix and ensure no double slashes
            const rewritten = path.replace(/^\/api/, "");
            return rewritten || "/";
          },
          configure: (proxy, _options) => {
            proxy.on('error', (err, _req, _res) => {
              console.log('proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, _res) => {
              console.log('Sending Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, _res) => {
              const statusCode = proxyRes.statusCode || 0;
              console.log('Received Response from the Target:', statusCode, req.url);
              // Handle redirects automatically
              if (statusCode >= 300 && statusCode < 400 && proxyRes.headers.location) {
                console.log('Following redirect to:', proxyRes.headers.location);
              }
            });
          },
        },
      },
    },
    plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    preview: {
      host: '0.0.0.0',
      port: 8070,
      allowedHosts: true, // Allow all hosts for production deployment
    },
  };
});
