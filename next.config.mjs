/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@google-cloud/text-to-speech", "kokoro-js", "@huggingface/transformers", "onnxruntime-node"],
};
export default nextConfig;
