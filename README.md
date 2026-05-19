# image-generating

Tool scripts for image workflow tests.

## create-ad-from-local-images.js

Use 2 existing local source images, then make 1 final advertisement image with `kvc-gate-mcp`.

Default inputs:
- `C:\Users\Lenovo\.pi\agent\outputs\source product-1.png`
- `C:\Users\Lenovo\.pi\agent\outputs\source person-1.png`

Fallback inputs if files above not present:
- `C:\Users\Lenovo\.pi\agent\outputs\source\product-1.png`
- `C:\Users\Lenovo\.pi\agent\outputs\source\person-1.png`

## Run

```bash
cd /d C:\Users\Lenovo\.pi\agent
node tools/image-generating/create-ad-from-local-images.js
```

Or pass explicit file paths:

```bash
node tools/image-generating/create-ad-from-local-images.js ^
  "C:\Users\Lenovo\.pi\agent\outputs\source\product-1.png" ^
  "C:\Users\Lenovo\.pi\agent\outputs\source\person-1.png"
```

## Output

Saved under:

```text
C:\Users\Lenovo\.pi\agent\outputs\ads\
```

## Processing Local Images with KVC Gate MCP

The tool integrates two KVC operations to process local images:

1. **`local_image_composite`**: Merges base (e.g., person) and overlay (e.g., product) images locally.
   - Requires base64 encoded strings for both images.
   - Coordinates (`x`, `y`) determine positioning.
2. **`kvc_image_edit`**: Uses the resulting composite as a reference to generate a professional-grade ad.
   - Sends base64 composite to KVC Gate for async processing.
   - Uses `gpt-image-2` for high-quality generation.
   - Automatically polls (`wait: true`) until the image is ready.

## Pro-Grade Ad Prompt Tips

Use professional grade aesthetic prompts. The script uses:
- **Visuals**: "high-end commercial look", "premium beverage campaign photograph", "professional lighting", "sharp packaging details".
- **Composition**: "hero product", "naturally presented", "balanced modern luxury".

To make ads more stunning:
- **Style**: Use keywords like `cinematic lighting`, `macro product photography`, `vibrant product highlights`, `soft-focus luxury background`.
- **Engagement**: Add `eye-catching composition`, `compelling brand story`, `upscale minimalist aesthetic`.
- **Technical**: Specify `8k resolution`, `photorealistic`, `commercial studio quality`.

Update the `prompt` variable in `create-ad-from-local-images.js` to experiment with these styles.