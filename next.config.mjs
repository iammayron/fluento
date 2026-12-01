/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node"],
};
export default nextConfig;
