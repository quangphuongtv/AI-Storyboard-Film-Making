import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Use high limits to support uploading base64 reference images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Helper to initialize Gemini SDK with optional override key from headers
function getGeminiClient(customApiKey?: string) {
  const apiKey = customApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Please configure it in Settings > Secrets or pass it as an override.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Endpoint 1: Generate Storyboard and Script
app.post("/api/generate-storyboard", async (req, res) => {
  try {
    const { idea, style, tone, sceneCount, aspect, language } = req.body;
    const customKey = req.headers["x-gemini-api-key"] as string | undefined;

    if (!idea) {
      return res.status(400).json({ error: "Yêu cầu cung cấp ý tưởng kịch bản (idea)." });
    }

    const ai = getGeminiClient(customKey);

    // Prepare robust model settings
    const systemInstruction = `You are an elite Hollywood scriptwriter, director, and storyboard artist.
Analyze the user's raw idea and parameters to generate a highly detailed, professional, structured video screenplay and storyboard.

Follow these strict constraints:
1. Identify major Film Elements (Characters, Locations, Props):
   - Characters: Name, a custom bracketed code like [character_hero_xyz], physical description in the requested output language, and a robust 2-panel English image-prompt ('prompt_tao_anh_2_panel') capturing their physical sheet.
   - Locations: Name, a custom bracketed code like [location_abc], scenery details in output language, and an English prompt ('prompt_tao_anh') for scenic generation.
   - Props: Name, a bracketed code like [prop_xyz], details in output language, and an English prompt ('prompt_tao_anh') for graphic generation.
2. Develop a chronologically flat set of sequential scenes (exact count requested, or partitioned dynamically if 'AUTO' / sceneCount is not a number, aiming for a complete narrative of around 4-6 scenes).
3. For each scene:
   - Provide scene index (so_phan_canh), time duration (thoi_luong, e.g. "00-03s"), list of elements involved (ma_tham_chieu_elements, e.g. ["[character_hero]", "[location_forest]"]), character action, camera movement, audio (voiceover, dialogue, SFX).
   - Write a rich English atmospheric photo prompt ('mo_ta_hinh_anh_ai_prompt') embedding relevant element reference codes.
   - Write a cinematic English video motion prompt ('ai_video_prompt') describing dynamic camera moves, actions, ending with 'No subtitle, No text, No background music'.
4. Translating Content:
   - All human-facing stories, dialogues, actions, cameras, layouts, descriptions must be returned in the requested language: "${language || "Vietnamese"}".
   - However, the image prompt fields 'prompt_tao_anh_2_panel', 'prompt_tao_anh', 'mo_ta_hinh_anh_ai_prompt', and 'ai_video_prompt' MUST remain in English to compatible with image generation models.
5. In the 2-panel character sheet Prompt, strictly use the English structural schema: 'top panel: close-up head-and-shoulders portrait | bottom panel: full-body action pose, flat neutral background'. This locks features.`;

    const prompt = `Generate a video script for the following concept:
Idea: "${idea}"
Video Style: "${style || "Cinematic Realistic"}"
Audio Tone: "${tone || "Epic / Inspirational"}"
Requested Scenes: "${sceneCount || "AUTO"}"
Aspect Ratio: "${aspect || "16:9"}"
Language: "${language || "Vietnamese"}"`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        videoTitle: {
          type: Type.STRING,
          description: "A gorgeous, striking title for this film project."
        },
        elements: {
          type: Type.OBJECT,
          properties: {
            characters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  code: { type: Type.STRING, description: "Unique bracketed code, e.g. [character_hero]" },
                  description: { type: Type.STRING, description: "Detailed physical attributes (hair, age, costume, vibe) in output language" },
                  prompt_tao_anh_2_panel: { type: Type.STRING, description: "English prompt: 'top panel: close-up head-and-shoulders portrait | bottom panel: full-body action pose', clean solid background" }
                },
                required: ["name", "code", "description", "prompt_tao_anh_2_panel"]
              }
            },
            locations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  code: { type: Type.STRING, description: "Unique bracketed code, e.g. [location_hq]" },
                  description: { type: Type.STRING, description: "Detailed look & feel in output language" },
                  prompt_tao_anh: { type: Type.STRING, description: "English visual scenery representation prompt" }
                },
                required: ["name", "code", "description", "prompt_tao_anh"]
              }
            },
            props: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  code: { type: Type.STRING, description: "Unique bracketed code, e.g. [prop_key]" },
                  description: { type: Type.STRING, description: "Prop usage & layout in output language" },
                  prompt_tao_anh: { type: Type.STRING, description: "English graphic prompt illustrating the item" }
                },
                required: ["name", "code", "description", "prompt_tao_anh"]
              }
            }
          },
          required: ["characters", "locations", "props"]
        },
        timeline: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              so_phan_canh: { type: Type.INTEGER },
              thoi_luong: { type: Type.STRING, description: "Duration block, e.g., '00-03s', '03-07s', ..." },
              ma_tham_chieu_elements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of character, location, or prop codes shown in this scene"
              },
              hanh_dong: { type: Type.STRING, description: "Detailed actors and object actions" },
              goc_quay: { type: Type.STRING, description: "Cinematography instructions, camera angles or lens focus" },
              audio: { type: Type.STRING, description: "Detailed script audio: speech, dialogue, voiceover narration, sound effects (SFX)" },
              mo_ta_hinh_anh_ai_prompt: { type: Type.STRING, description: "Rich, atmospheric photo description for image generation in English" },
              ai_video_prompt: { type: Type.STRING, description: "Detailed motion prompt describing lens camera moves, character action, ending with 'No subtitle, No text, No background music'" }
            },
            required: [
              "so_phan_canh",
              "thoi_luong",
              "ma_tham_chieu_elements",
              "hanh_dong",
              "goc_quay",
              "audio",
              "mo_ta_hinh_anh_ai_prompt",
              "ai_video_prompt"
            ]
          }
        }
      },
      required: ["videoTitle", "elements", "timeline"]
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.9,
      }
    });

    const outputText = response.text;
    if (!outputText) {
      throw new Error("Mô hình không trả về nội dung kịch bản.");
    }

    const parsedData = JSON.parse(outputText.trim());
    return res.status(200).json(parsedData);

  } catch (error: any) {
    console.error("Storyboard generation failed: ", error);
    return res.status(500).json({ error: error.message || "Failed to generate script" });
  }
});

// Endpoint 2: Generate Consistent Images via Reference Guide
app.post("/api/generate-demo-image", async (req, res) => {
  try {
    const { prompt, aspectRatio, references } = req.body;
    const customKey = req.headers["x-gemini-api-key"] as string | undefined;

    if (!prompt) {
      return res.status(400).json({ error: "Yêu cầu prompt vẽ ảnh." });
    }

    const ai = getGeminiClient(customKey);

    const parts: any[] = [];

    // Protocol: Add reference images as separate parts in context if they are generated already
    if (references && Array.isArray(references)) {
      for (const element of references) {
        if (element.base64) {
          // Strip header e.g. data:image/png;base64, if client sends full data URL
          const cleanBase64 = element.base64.replace(/^data:image\/[^;]+;base64,/, "");
          parts.push({
            inlineData: {
              data: cleanBase64,
              mimeType: "image/png"
            }
          });
        }
      }
    }

    // Append the primary text prompt part directing Gemini to reference styles and characters
    parts.push({
      text: `Generate an elegant, high-quality, professional production storyboard artwork.
We require absolute design, clothing, and character continuity with any provided reference images above.

Prompt instructions: ${prompt}

Important Style Directives:
- Render exactly what is described.
- Maintain visual theme, tone, attire, hair, and face structures from reference panels if characters are present.
- Cinematic lighting, professional grade storyboard.
- Avoid blurry shots, weird limbs, or text overlay.`
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio || "16:9" // supports "1:1", "3:4", "4:3", "9:16", "16:9"
        }
      }
    });

    // Find the inlineData output in response parts
    let base64Image = "";
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          base64Image = part.inlineData.data;
          break;
        }
      }
    }

    if (!base64Image) {
      throw new Error("Mô hình không trả về ảnh. Có thể prompt của bạn vi phạm chính sách nội dung hoặc mô hình lỗi.");
    }

    return res.status(200).json({
      imageUrl: `data:image/png;base64,${base64Image}`,
      rawBase64: base64Image
    });

  } catch (error: any) {
    console.error("Image generation failed: ", error);
    return res.status(500).json({ error: error.message || "Failed to generate image" });
  }
});

// Configure Vite middleware in development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express server running on http://localhost:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });
}

startServer();
