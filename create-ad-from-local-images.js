const fs = require("fs");
const path = require("path");

const AGENT_DIR = path.resolve(__dirname, "../..");
const OUTPUT_DIR = path.join(AGENT_DIR, "outputs");
const RESULT_DIR = path.join(OUTPUT_DIR, "ads");
const KVC_MCP_URL = process.env.KVC_MCP_URL || "https://gate.solution.qzz.io/mcp";
const KVC_TOKEN = process.env.KVC_TOKEN || "kvc_ba7344a729bcada7327517a3b81fa12a8dfc751a40dc52c4";

const DEFAULT_PRODUCT_PATHS = [
  path.join(OUTPUT_DIR, "source product-1.png"),
  path.join(OUTPUT_DIR, "source", "product-1.png"),
];

const DEFAULT_PERSON_PATHS = [
  path.join(OUTPUT_DIR, "source person-1.png"),
  path.join(OUTPUT_DIR, "source", "person-1.png"),
];

function firstExisting(paths) {
  const found = paths.find((p) => fs.existsSync(p));
  if (!found) throw new Error(`Missing input image. Tried:\n${paths.join("\n")}`);
  return found;
}

function readImageAsBase64(filePath) {
  return fs.readFileSync(filePath).toString("base64");
}

async function callKvcMcp(toolName, args) {
  const response = await fetch(KVC_MCP_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KVC_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name: toolName, arguments: args },
    }),
  });

  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch (err) {
    throw new Error(`KVC MCP returned non-JSON response: ${text.slice(0, 500)}`);
  }

  if (payload.error) throw new Error(payload.error.message || JSON.stringify(payload.error));
  return payload.result;
}

function extractStructured(result) {
  if (result?.structuredContent) return result.structuredContent;

  const text = result?.content?.[0]?.text;
  if (text && text.trim().startsWith("{")) return JSON.parse(text);

  throw new Error(text || "Tool result has no structured JSON payload");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function saveFinalImage(data) {
  fs.mkdirSync(RESULT_DIR, { recursive: true });

  const b64 = data.b64_json || data.response_body?.data?.[0]?.b64_json;
  if (!b64) throw new Error(`No final b64_json found in KVC response keys: ${Object.keys(data).join(", ")}`);

  const finalPath = path.join(RESULT_DIR, `advertise-product-${Date.now()}.png`);
  fs.writeFileSync(finalPath, Buffer.from(b64, "base64"));
  return finalPath;
}

async function main() {
  const productPath = process.argv[2] || firstExisting(DEFAULT_PRODUCT_PATHS);
  const personPath = process.argv[3] || firstExisting(DEFAULT_PERSON_PATHS);

  if (!fs.existsSync(productPath)) throw new Error(`Product image not found: ${productPath}`);
  if (!fs.existsSync(personPath)) throw new Error(`Person image not found: ${personPath}`);

  console.log("Product source:", productPath);
  console.log("Person source:", personPath);

  console.log("Calling kvc-gate-mcp local_image_composite...");
  const compositeResult = await callKvcMcp("local_image_composite", {
    base_image_base64: readImageAsBase64(personPath),
    overlay_image_base64: readImageAsBase64(productPath),
    x: 350,
    y: 500,
    width: 350,
    height: 350,
    opacity: 1,
    quality: 90,
  });
  const compositeData = extractStructured(compositeResult);
  const compositeB64 = compositeData.b64_json;
  if (!compositeB64) throw new Error("Composite step returned no b64_json");

  const prompt = [
    "Transform into a stunning, professional-grade product advertisement.",
    "Keep the person and product from the reference, ensuring they are perfectly integrated.",
    "Style: High-end commercial beverage campaign, cinematic lighting, vibrant product highlights, sharp professional focus on packaging, elegant luxury aesthetic.",
    "Composition: Eye-catching and balanced, person naturally interacting with the hero product, clean premium minimalist studio background with subtle high-end gradients.",
    "Technical: 8k resolution, photorealistic, commercial studio quality, meticulous attention to detail, polished and refined.",
  ].join(" ");

  let data;
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      console.log(`Calling kvc-gate-mcp kvc_image_edit... attempt ${attempt}/3`);
      const result = await callKvcMcp("kvc_image_edit", {
        prompt,
        model: "gpt-image-2",
        image_base64: compositeB64,
        image_mime_type: "image/jpeg",
        filename: "reference-composite.jpg",
        wait: true,
        save_local: false,
        quality: "high",
        size: "1024x1024",
      });
      data = extractStructured(result);
      break;
    } catch (err) {
      lastError = err;
      const message = String(err.message || err);
      if (!message.includes("polling timed out") || attempt === 3) break;
      console.log("Edit timed out. Retry...");
      await sleep(3000);
    }
  }

  if (!data) throw lastError;

  const finalPath = saveFinalImage(data);
  console.log("DONE. Result image:", finalPath);
}

main().catch((err) => {
  console.error("FAILED:", err.message || err);
  process.exit(1);
});
