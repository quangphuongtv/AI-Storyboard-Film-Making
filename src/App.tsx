import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Film,
  Camera,
  Paintbrush,
  Download,
  Upload,
  Play,
  Copy,
  Plus,
  RotateCcw,
  History,
  Settings,
  Key,
  FileText,
  Check,
  AlertCircle,
  Trash2,
  Globe,
  X,
  ChevronRight,
  Info,
  ExternalLink,
  Eye
} from "lucide-react";
import { VideoProject, FilmCharacter, FilmLocation, FilmProp, StoryboardScene } from "./types";

// Safe LocalStorage wrapper for sandbox environment robust fallback
const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn("Storage sandbox constraint active; unable to read key.", e);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn("Storage sandbox constraint active; unable to write key.", e);
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn("Storage sandbox constraint active; unable to delete key.", e);
    }
  }
};

const PRESETS = [
  {
    title: "Chuyến Săn Đêm Shinjuku",
    idea: "Kenji, một samurai nửa máy (cyborg) mang áo choàng truyền thống rách nát và đôi mắt máy phát sáng đỏ, đi lùng sục kiếm sỹ bóng tối ẩn dật trong con hẻm Shinjuku ngập nước, phản chiếu đầy ánh sáng bảng hiệu hologram cực màu sắc.",
    style: "Neon Cyberpunk 2077",
    tone: "Kịch tính / Noir / Điện ảnh hối hả",
    sceneCount: "4",
    aspect: "16:9",
    language: "Vietnamese"
  },
  {
    title: "Vương Quốc Trực Bản Trên Mây",
    idea: "Một cô bé học việc phù thủy cầm chiếc đèn lồng ma thuật pha lê bay qua ngôi làng lơ lửng trên các mô mây bồng bềnh lúc hoàng hôn buông xuống, những căn nhà gỗ nhỏ phát ra làn khói ấm áp.",
    style: "Studio Ghibli Watercolor",
    tone: "Sử thi / Thơ mộng / Chữa lành",
    sceneCount: "4",
    aspect: "16:9",
    language: "Vietnamese"
  },
  {
    title: "Nhà khảo cổ tò mò",
    idea: "An archaeologist discovers a mechanical glowing crystal scarab in an ancient Egyptian chamber deep within a pyramid.",
    style: "Cinematic Hyper-real",
    tone: "Bí ẩn / Hồi hộp / Kỳ vĩ",
    sceneCount: "4",
    aspect: "16:9",
    language: "English"
  }
];

export default function App() {
  // Input parameter states
  const [idea, setIdea] = useState(PRESETS[0].idea);
  const [style, setStyle] = useState(PRESETS[0].style);
  const [tone, setTone] = useState(PRESETS[0].tone);
  const [sceneCount, setSceneCount] = useState(PRESETS[0].sceneCount);
  const [aspect, setAspect] = useState(PRESETS[0].aspect);
  const [language, setLanguage] = useState(PRESETS[0].language);

  // App & Pipeline general states
  const [customApiKey, setCustomApiKey] = useState("");
  const [showApiKeyPopover, setShowApiKeyPopover] = useState(false);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [activeProject, setActiveProject] = useState<VideoProject | null>(null);
  const [history, setHistory] = useState<VideoProject[]>([]);
  const [message, setMessage] = useState<{ text: string; type: "info" | "success" | "error" } | null>(null);

  // Clipboard preview triggers
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [copiedSceneIndex, setCopiedSceneIndex] = useState<number | null>(null);

  // Hidden file input ref for JSON recovery
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Initial configuration load from safe storage
  useEffect(() => {
    const savedKey = safeLocalStorage.getItem("custom_gemini_api_key_override") || "";
    setCustomApiKey(savedKey);

    const savedHistoryStr = safeLocalStorage.getItem("storyboard_project_history");
    if (savedHistoryStr) {
      try {
        const parsed = JSON.parse(savedHistoryStr) as VideoProject[];
        setHistory(parsed);
        if (parsed.length > 0) {
          setActiveProject(parsed[0]);
          // Sync configuration with loaded active project
          setIdea(parsed[0].idea || "");
          setStyle(parsed[0].style || "");
          setTone(parsed[0].tone || "");
          setSceneCount(parsed[0].sceneCount || "4");
          setAspect(parsed[0].aspect || "16:9");
          setLanguage(parsed[0].language || "Vietnamese");
        }
      } catch (e) {
        console.error("Failed to restore history", e);
      }
    }
  }, []);

  // Show a temporary banner message helper
  const triggerMessage = (text: string, type: "info" | "success" | "error" = "info") => {
    setMessage({ text, type });
    setTimeout(() => {
      setMessage(null);
    }, 5000);
  };

  // 2. Save active API key override
  const handleSaveApiKey = (val: string) => {
    setCustomApiKey(val);
    safeLocalStorage.setItem("custom_gemini_api_key_override", val);
    triggerMessage("Đã lưu cấu hình API Key cá nhân", "success");
    setShowApiKeyPopover(false);
  };

  // 3. Reset pipeline inputs
  const handleReset = () => {
    setIdea("");
    setStyle("Cinematic Hyper-real");
    setTone("Kịch tính / Noir / Điện ảnh hối hạ");
    setSceneCount("4");
    setAspect("16:9");
    setLanguage("Vietnamese");
    triggerMessage("Đã lập lại cấu hình kịch bản ban đầu", "info");
  };

  // 4. Update the history array & persist locally
  const saveToHistory = (updatedProj: VideoProject, fullHistory = history) => {
    const filtered = fullHistory.filter((item) => item.id !== updatedProj.id);
    const newHistory = [updatedProj, ...filtered].slice(0, 15); // keep max 15
    setHistory(newHistory);
    safeLocalStorage.setItem("storyboard_project_history", JSON.stringify(newHistory));
  };

  // 5. Generate entire structured storyboard draft (Giai đoạn 1)
  const handleGenerateScript = async () => {
    if (!idea.trim()) {
      triggerMessage("Vui lòng nhập tóm tắt ý tưởng video kịch bản", "error");
      return;
    }

    setIsGeneratingStoryboard(true);
    triggerMessage("Đang gửi ý tưởng tới mô hình Biên kịch chuyên sâu gemini-3.5-flash...", "info");

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey) {
        headers["x-gemini-api-key"] = customApiKey;
      }

      const response = await fetch("/api/generate-storyboard", {
        method: "POST",
        headers,
        body: JSON.stringify({
          idea,
          style,
          tone,
          sceneCount,
          aspect,
          language
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Server responded with status code ${response.status}`);
      }

      const data = await response.json();

      const newProject: VideoProject = {
        id: "proj_" + Date.now(),
        videoTitle: data.videoTitle || "Kịch bản phân cảnh mới",
        createdAt: new Date().toISOString(),
        idea,
        style,
        tone,
        sceneCount,
        aspect,
        language,
        elements: {
          characters: (data.elements?.characters || []).map((c: any) => ({ ...c, image: undefined, isGenerating: false })),
          locations: (data.elements?.locations || []).map((l: any) => ({ ...l, image: undefined, isGenerating: false })),
          props: (data.elements?.props || []).map((p: any) => ({ ...p, image: undefined, isGenerating: false })),
        },
        timeline: (data.timeline || []).map((s: any) => ({ ...s, image: undefined, isGenerating: false })),
      };

      setActiveProject(newProject);
      saveToHistory(newProject);
      triggerMessage("Khởi tạo cấu trúc phân cảnh AI thành công hoàn hảo!", "success");

    } catch (e: any) {
      console.error(e);
      triggerMessage(`Lỗi biên kịch: ${e.message}`, "error");
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  // 6. Generate single Film element artwork with Character Sheet logic (Giai đoạn 2)
  const handleGenerateElementImage = async (type: "characters" | "locations" | "props", index: number) => {
    if (!activeProject) return;

    // Get specific object
    const targetElement = activeProject.elements[type][index];
    const promptToUse = type === "characters" ? targetElement.prompt_tao_anh_2_panel : targetElement.prompt_tao_anh;

    // Set generating status
    const updatedProject = { ...activeProject };
    updatedProject.elements[type][index].isGenerating = true;
    setActiveProject(updatedProject);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey) {
        headers["x-gemini-api-key"] = customApiKey;
      }

      // Generate element with no references (since elements are the base reference layers)
      const res = await fetch("/api/generate-demo-image", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt: `${promptToUse}. Render under the aesthetic of typical ${activeProject.style || "Cinematic Realistic"} and mood ${activeProject.tone || "Creative"}.`,
          aspectRatio: type === "characters" ? "1:1" : activeProject.aspect || "16:9",
          references: []
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Không thể vẽ ảnh nguyên bản.");
      }

      const result = await res.json();

      const finalProject = { ...activeProject };
      finalProject.elements[type][index].image = result.imageUrl;
      finalProject.elements[type][index].isGenerating = false;

      setActiveProject(finalProject);
      saveToHistory(finalProject);
      triggerMessage(`Đã vẽ xong hình minh họa Element: ${targetElement.name}`, "success");

    } catch (e: any) {
      console.error(e);
      const finalProject = { ...activeProject };
      finalProject.elements[type][index].isGenerating = false;
      setActiveProject(finalProject);
      triggerMessage(`Lỗi sinh ảnh element: ${e.message}`, "error");
    }
  };

  // 7. Generate Scene Image with Consistent Reference Protocol mapping (Giai đoạn 2)
  const handleGenerateSceneImage = async (sceneIndex: number) => {
    if (!activeProject) return;

    const targetScene = activeProject.timeline[sceneIndex];
    if (!targetScene) return;

    // Extract reference elements already generated within the active session
    const resolvedReferences: { name: string; code: string; base64: string }[] = [];
    const elementsToTrace = targetScene.ma_tham_chieu_elements || [];

    // Check characters
    activeProject.elements.characters.forEach((char) => {
      if (elementsToTrace.includes(char.code) && char.image) {
        resolvedReferences.push({ name: char.name, code: char.code, base64: char.image });
      }
    });
    // Check locations
    activeProject.elements.locations.forEach((loc) => {
      if (elementsToTrace.includes(loc.code) && loc.image) {
        resolvedReferences.push({ name: loc.name, code: loc.code, base64: loc.image });
      }
    });
    // Check props
    activeProject.elements.props.forEach((p) => {
      if (elementsToTrace.includes(p.code) && p.image) {
        resolvedReferences.push({ name: p.name, code: p.code, base64: p.image });
      }
    });

    // Set interactive loader
    const updatedProject = { ...activeProject };
    updatedProject.timeline[sceneIndex].isGenerating = true;
    setActiveProject(updatedProject);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey) {
        headers["x-gemini-api-key"] = customApiKey;
      }

      // Format custom message mentioning the references to Gemini
      let extendedPrompt = targetScene.mo_ta_hinh_anh_ai_prompt;
      if (resolvedReferences.length > 0) {
        extendedPrompt += `\nKeep consistent characters and environments styled exactly like the attached reference portraits/settings: ${resolvedReferences.map(r => r.name).join(", ")}.`;
      }

      const res = await fetch("/api/generate-demo-image", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt: `${extendedPrompt}. Render in style ${activeProject.style || "Cinematic Realistic"} and composition details.`,
          aspectRatio: activeProject.aspect || "16:9",
          references: resolvedReferences // Sending inline structures directly to server endpoint
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Không thể phác họa layout phân cảnh này.");
      }

      const result = await res.json();

      const finalProject = { ...activeProject };
      finalProject.timeline[sceneIndex].image = result.imageUrl;
      finalProject.timeline[sceneIndex].isGenerating = false;

      setActiveProject(finalProject);
      saveToHistory(finalProject);
      triggerMessage(`Phục tùng quy trình liên quan cảnh vẽ thành công phân cảnh ${targetScene.so_phan_canh}!`, "success");

    } catch (e: any) {
      console.error(e);
      const finalProject = { ...activeProject };
      finalProject.timeline[sceneIndex].isGenerating = false;
      setActiveProject(finalProject);
      triggerMessage(`Lỗi sinh ảnh phân cảnh: ${e.message}`, "error");
    }
  };

  // 8. Delete historical project from list
  const handleDeleteHistory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newHistory = history.filter((p) => p.id !== id);
    setHistory(newHistory);
    safeLocalStorage.setItem("storyboard_project_history", JSON.stringify(newHistory));

    if (activeProject && activeProject.id === id) {
      setActiveProject(newHistory.length > 0 ? newHistory[0] : null);
    }
    triggerMessage("Đã xóa dự án khỏi dòng lịch sử", "info");
  };

  // 9. Load presets instantly
  const handleSelectPreset = (p: typeof PRESETS[0]) => {
    setIdea(p.idea);
    setStyle(p.style);
    setTone(p.tone);
    setSceneCount(p.sceneCount);
    setAspect(p.aspect || "16:9");
    setLanguage(p.language || "Vietnamese");
    triggerMessage(`Đã tải kịch bản thiết lập nhanh: ${p.title}`, "success");
  };

  // 10. Copy Markdown Representation
  const copyMarkdownToClipboard = () => {
    if (!activeProject) return;

    let md = `# Kịch Bản Phân Cảnh: ${activeProject.videoTitle}\n\n`;
    md += `**Ý tưởng:** ${activeProject.idea}\n`;
    md += `**Phong cách:** ${activeProject.style} | **Tông Giọng:** ${activeProject.tone} | **Khung hình:** ${activeProject.aspect}\n\n`;

    md += `## THÀNH PHẦN PHIM (CORE ELEMENTS)\n\n`;
    md += `### Nhân vật:\n`;
    activeProject.elements.characters.forEach((c) => {
      md += `- **${c.name}** [${c.code}]: ${c.description}\n`;
    });
    md += `\n### Bối cảnh chính:\n`;
    activeProject.elements.locations.forEach((l) => {
      md += `- **${l.name}** [${l.code}]: ${l.description}\n`;
    });
    md += `\n### Đạo cụ sành điệu:\n`;
    activeProject.elements.props.forEach((p) => {
      md += `- **${p.name}** [${p.code}]: ${p.description}\n`;
    });

    md += `\n## DÒNG THỜI GIAN PHÂN CẢNH (STORYBOARD)\n\n`;
    activeProject.timeline.forEach((s) => {
      md += `### Phân cảnh ${s.so_phan_canh} (${s.thoi_luong})\n`;
      md += `- **Tham chiếu:** ${s.ma_tham_chieu_elements.join(", ")}\n`;
      md += `- **Hành động & Diễn tiến:** ${s.hanh_dong}\n`;
      md += `- **Góc quay camera:** ${s.goc_quay}\n`;
      md += `- **Âm thanh & Thoại thoại:** ${s.audio}\n`;
      md += `- **Hình ảnh Prompt (English):** \`${s.mo_ta_hinh_anh_ai_prompt}\`\n`;
      md += `- **Video motion (English):** \`${s.ai_video_prompt}\`\n\n`;
    });

    navigator.clipboard.writeText(md).then(() => {
      setCopiedText("markdown");
      triggerMessage("Đã sao chép định dạng kịch bản Markdown!", "success");
      setTimeout(() => setCopiedText(null), 2000);
    });
  };

  // 11. Download Markdown (.md)
  const downloadMarkdownFile = () => {
    if (!activeProject) return;

    let md = `# ${activeProject.videoTitle}\n\n`;
    md += `*Ý tưởng phim:* ${activeProject.idea}\n\n`;
    md += `*Phong cách:* ${activeProject.style}\n`;
    md += `*Tông giọng:* ${activeProject.tone}\n`;
    md += `*Tỷ lệ khung hình:* ${activeProject.aspect}\n`;
    md += `*Ngôn ngữ:* ${activeProject.language}\n\n`;

    md += `## THÀNH PHẦN HOẠT CẢNH\n\n`;
    activeProject.elements.characters.forEach(c => {
      md += `* **Nhân vật ${c.name}** (${c.code}): ${c.description}\n`;
    });
    activeProject.elements.locations.forEach(l => {
      md += `* **Bối cảnh ${l.name}** (${l.code}): ${l.description}\n`;
    });
    activeProject.elements.props.forEach(p => {
      md += `* **Đạo cụ ${p.name}** (${p.code}): ${p.description}\n`;
    });

    md += `\n## CHI TIẾT PHÂN CẢNH TIMELINE\n\n`;
    activeProject.timeline.forEach(s => {
      md += `### Phân Cảnh ${s.so_phan_canh} [Thời lượng: ${s.thoi_luong}]\n`;
      md += `* **Diễn xuất & Vận động:** ${s.hanh_dong}\n`;
      md += `* **Góc máy kỹ thuật:** ${s.goc_quay}\n`;
      md += `* **Thoại & SFX âm thanh:** ${s.audio}\n`;
      md += `* **Mảng mã tham chiếu:** ${s.ma_tham_chieu_elements.join(", ")}\n`;
      md += `* **Prompt hình ảnh:** \`${s.mo_ta_hinh_anh_ai_prompt}\`\n`;
      md += `* **Prompt video:** \`${s.ai_video_prompt}\`\n\n`;
    });

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${activeProject.videoTitle.toLowerCase().replace(/\s+/g, "_")}_script.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerMessage("Tải tệp tin kịch bản markdown thành công", "success");
  };

  // 12. Export current project setup, timeline & generated base64 illustrations directly to a single .JSON format
  const exportFullProjectAsJSON = () => {
    if (!activeProject) return;

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeProject, null, 2));
    const dlAnchorElem = document.createElement("a");
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `storyboard_${activeProject.videoTitle.toLowerCase().replace(/\s+/g, "_")}.json`);
    dlAnchorElem.click();
    triggerMessage("Xuất tệp phục hồi dự án JSON thành công!", "success");
  };

  // 13. Import & Re-hydrate configuration back into the React App state (Offline preservation engine)
  const handleJSONFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const files = e.target.files;
    if (!files || files.length === 0) return;

    fileReader.onload = event => {
      try {
        const resultText = event.target?.result;
        if (typeof resultText !== "string") return;

        const parsedProject = JSON.parse(resultText) as VideoProject;

        if (!parsedProject.videoTitle || !parsedProject.elements || !parsedProject.timeline) {
          throw new Error("Cấu trúc file JSON không chính quy hoặc thiếu thành phần cốt lõi.");
        }

        // Add to React projects list and select immediately
        setActiveProject(parsedProject);
        saveToHistory(parsedProject);

        // Sync parameters back with imported values
        setIdea(parsedProject.idea || "");
        setStyle(parsedProject.style || "");
        setTone(parsedProject.tone || "");
        setSceneCount(parsedProject.sceneCount || "4");
        setAspect(parsedProject.aspect || "16:9");
        setLanguage(parsedProject.language || "Vietnamese");

        triggerMessage(`Phục hồi trọn vẹn 100% dự án "${parsedProject.videoTitle}" thành công!`, "success");
      } catch (err: any) {
        triggerMessage(`Lỗi đọc file JSON: ${err.message}`, "error");
      }
    };
    fileReader.readAsText(files[0]);
    if (fileInputRef.current) fileInputRef.current.value = ""; // clear
  };

  // Drag and drop loader
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type === "application/json") {
      const fileReader = new FileReader();
      fileReader.onload = event => {
        try {
          const parsedProject = JSON.parse(event.target?.result as string) as VideoProject;
          if (parsedProject.videoTitle && parsedProject.elements && parsedProject.timeline) {
            setActiveProject(parsedProject);
            saveToHistory(parsedProject);
            setIdea(parsedProject.idea || "");
            setStyle(parsedProject.style || "");
            setTone(parsedProject.tone || "");
            setSceneCount(parsedProject.sceneCount || "4");
            setAspect(parsedProject.aspect || "16:9");
            setLanguage(parsedProject.language || "Vietnamese");
            triggerMessage(`Phục phục dữ liệu thả thả nhanh thành công: ${parsedProject.videoTitle}`, "success");
          }
        } catch (err) {
          triggerMessage("Định dạng thả thả không chính xác.", "error");
        }
      };
      fileReader.readAsText(file);
    }
  };

  return (
    <div
      id="main-container"
      className="flex flex-col h-screen w-full bg-[#333333] text-white font-sans overflow-hidden select-none"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* 1. Header Bar đặc trưng */}
      <header
        id="app-header"
        className="h-20 sticky top-0 z-50 bg-[#444444]/55 backdrop-blur-lg border-b-2 border-white/10 px-6 flex items-center justify-between shadow-2xl shrink-0"
      >
        <div className="flex flex-col">
          <h1 className="text-xl font-bold tracking-tighter text-white flex items-center gap-1.5">
            <Film className="w-5 h-5 text-amber-500 fill-amber-500/10" />
            TRÌNH BIÊN DỊCH PHÂN CẢNH AI
          </h1>
          <span className="text-xs font-semibold purple-glow-flow tracking-widest leading-none mt-1">
            AI STORYBOARD & SCRIPT GENERATOR
          </span>
        </div>

        {/* Action Buttons with active glow & physics click effects */}
        <div className="flex items-center space-x-3">
          {/* Custom File Uploader for instant JSON restoration */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 bg-[#2b2b2b] hover:bg-[#383838] border border-white/10 rounded-sm text-xs font-semibold py-2 px-3 hover:text-amber-400 transition-all cursor-pointer active:scale-95"
            title="Import kịch bản .JSON phục hồi trạng thái"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">NẠP LẠI (RESTORE)</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleJSONFileImport}
            className="hidden"
            accept=".json"
          />

          <button
            onClick={handleGenerateScript}
            disabled={isGeneratingStoryboard}
            className={`active-click glow-flow-btn-amber bg-[#f59e0b] hover:bg-amber-600 text-black font-extrabold py-2 px-5 rounded-sm text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer glow-flow-btn ${
              isGeneratingStoryboard ? "opacity-40 cursor-not-allowed" : ""
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isGeneratingStoryboard ? "ĐANG SOẠN THẢO..." : "BIÊN SOẠN KỊCH BẢN"}
          </button>

          <button
            onClick={handleReset}
            className="active-click glow-flow-btn-rose border-2 border-[#fb7185] text-[#fb7185] hover:bg-[#fb7185] hover:text-white font-bold py-2 px-4 rounded-sm text-xs uppercase tracking-wider transition-all cursor-pointer glow-flow-btn-red"
          >
            LÀM MỚI
          </button>
        </div>
      </header>

      {/* Floating System Announcements */}
      {message && (
        <div className="fixed top-22 right-6 z-50 max-w-md pointer-events-none animate-bounce">
          <div
            className={`p-4 rounded shadow-2xl border flex items-start gap-2.5 ${
              message.type === "error"
                ? "bg-rose-950/90 border-rose-500 text-rose-200"
                : message.type === "success"
                ? "bg-emerald-950/90 border-emerald-500 text-emerald-200"
                : "bg-slate-900/95 border-amber-500 text-amber-200"
            }`}
          >
            <Info className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold block text-xs tracking-wider uppercase mb-0.5">Hệ thống thông báo</span>
              <p className="text-xs leading-relaxed font-medium">{message.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Main Workspace Layout Grid */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* LEFT ASIDE: PARAMETERS CONTROL CENTER */}
        <aside
          id="control-sidebar"
          className="w-[320px] bg-[#1A1A1C] border-r border-white/5 p-5 flex flex-col space-y-6 shadow-2xl overflow-y-auto shrink-0 select-text"
        >
          {/* Section: Ideas */}
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-2 font-bold">
              Ý TƯỞNG THÔ (SCRATCHPAD)
            </h3>
            <textarea
              className="w-full h-24 bg-[#232326] border border-white/10 rounded p-2.5 text-xs text-white leading-relaxed placeholder-white/20 focus:outline-none focus:border-amber-500 resize-none font-medium"
              placeholder="Nhập tóm tắt kịch bản của bạn tại đây... (Ví dụ: Ninja phi thân qua các tòa cao ốc, rượt đuổi bằng xe moto bay hầm hố)"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
            />

            {/* Presets Grid */}
            <div className="mt-2.5">
              <span className="text-[10px] text-white/45 font-semibold block mb-1.5">Gợi ý mẫu kích hoạt nhanh:</span>
              <div className="grid grid-cols-1 gap-1.5">
                {PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSelectPreset(p)}
                    className="text-left bg-white/5 hover:bg-white/10 border border-white/5 rounded p-2 text-[11px] leading-snug text-white/80 transition-colors"
                  >
                    🚀 <strong className="text-amber-400 font-bold">{p.title}</strong> - <span className="opacity-75">{p.style}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section: Advanced Settings */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">
                CẤU HÌNH THAM SỐ PHIM
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="flex flex-col space-y-1">
                <label className="text-[10px] text-white/50 tracking-wider font-extrabold uppercase">
                  PHONG CÁCH (STYLE)
                </label>
                <select
                  className="bg-[#2A2A2D] border border-white/10 rounded px-2 py-1.5 text-xs text-white/90 focus:outline-none focus:border-amber-500 font-medium"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                >
                  <option value="Studio Ghibli Watercolor">Studio Ghibli Watercolor (Hoạt Họa Màu Nước)</option>
                  <option value="Neon Cyberpunk 2077">Neon Cyberpunk 2077 (Khoa Học Viễn Tưởng)</option>
                  <option value="Cinematic Hyper-real">Cinematic Hyper-real (Điện Ảnh Siêu Thực)</option>
                  <option value="Classic Noir Ink Sketch">Classic Noir Ink Sketch (Phác Họa Mực Đen Trắng)</option>
                  <option value="Pixar 3D Render style">Pixar 3D Render style (Thế Giới Hoạt Hình 3D)</option>
                  <option value="Epic Fantasy Oil Paint">Epic Fantasy Oil Paint (Sơn Dầu Kỳ Ảo Sử Thi)</option>
                </select>
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-[10px] text-white/50 tracking-wider font-extrabold uppercase">
                  TÔNG GIỌNG PHIM (AUDIO TONE)
                </label>
                <select
                  className="bg-[#2A2A2D] border border-white/10 rounded px-2 py-1.5 text-xs text-white/90 focus:outline-none focus:border-amber-500 font-medium"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                >
                  <option value="Kịch tính / Noir / Điện ảnh hối hả">Kịch tính / Noir (Drama Synth-Wave)</option>
                  <option value="Sử thi / Thơ mộng / Chữa lành">Sử thi / Thơ mộng / Chữa lành (Epic Ambient)</option>
                  <option value="Hài hước / Trào phúng / Sôi nổi">Hài hước / Trào phúng (Cheerful SFX)</option>
                  <option value="Kinh dị / Giật gân / Ma mị">Kinh dị / Giật gân (Dark Mysterious Strings)</option>
                  <option value="Cổ điển / Nhã nhặn / Trầm uất">Cổ điển / Nhã nhặn (Violin & Piano)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] text-white/50 tracking-wider font-extrabold uppercase text-ellipsis overflow-hidden whitespace-nowrap">
                    KHUNG HÌNH (ASPECT)
                  </label>
                  <select
                    className="bg-[#2A2A2D] border border-white/10 rounded px-1.5 py-1.5 text-xs text-white/90 focus:outline-none focus:border-amber-500 font-medium"
                    value={aspect}
                    onChange={(e) => setAspect(e.target.value)}
                  >
                    <option value="16:9">Wide 16:9</option>
                    <option value="9:16">Short 9:16</option>
                    <option value="4:3">Retro 4:3</option>
                    <option value="1:1">Square 1:1</option>
                  </select>
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] text-white/50 tracking-wider font-extrabold uppercase text-ellipsis overflow-hidden whitespace-nowrap">
                    SỐ CẢNH (SCENE)
                  </label>
                  <select
                    className="bg-[#2A2A2D] border border-white/10 rounded px-1.5 py-1.5 text-xs text-white/90 focus:outline-none focus:border-amber-500 font-medium"
                    value={sceneCount}
                    onChange={(e) => setSceneCount(e.target.value)}
                  >
                    <option value="AUTO">AUTO (Tự chia)</option>
                    <option value="3">3 Cảnh</option>
                    <option value="4">4 Cảnh</option>
                    <option value="5">5 Cảnh</option>
                    <option value="6">6 Cảnh</option>
                    <option value="8">8 Cảnh</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-[10px] text-white/50 tracking-wider font-extrabold uppercase">
                  NGÔN NGỮ ĐẦU RA
                </label>
                <select
                  className="bg-[#2A2A2D] border border-white/10 rounded px-2 py-1.5 text-xs text-white/90 focus:outline-none focus:border-amber-500 font-medium"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="Vietnamese">Tiếng Việt (Vietnamese)</option>
                  <option value="English">Tiếng Anh (English)</option>
                  <option value="Japanese">Tiếng Nhật (Japanese)</option>
                  <option value="Korean">Tiếng Hàn (Korean)</option>
                  <option value="French">Tiếng Pháp (French)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section: Project History Cascade Index */}
          <section className="flex-1 flex flex-col justify-end min-h-[160px] border-t border-white/10 pt-4">
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-2 flex items-center gap-1 font-bold">
              <History className="w-3.5 h-3.5 text-amber-500" />
              LỊCH SỬ DỰ ÁN ({history.length})
            </h3>

            {history.length === 0 ? (
              <div className="flex-1 flex items-center justify-center border border-dashed border-white/5 rounded-xs p-4 bg-white/2">
                <span className="text-[10px] text-white/20 italic text-center">Chưa có dự án được biên soạn trước đây</span>
              </div>
            ) : (
              <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[150px] pr-1">
                {history.map((proj) => {
                  const isActive = activeProject?.id === proj.id;
                  return (
                    <div
                      key={proj.id}
                      onClick={() => {
                        setActiveProject(proj);
                        setIdea(proj.idea || "");
                        setStyle(proj.style || "");
                        setTone(proj.tone || "");
                        setSceneCount(proj.sceneCount || "4");
                        setAspect(proj.aspect || "16:9");
                        setLanguage(proj.language || "Vietnamese");
                        triggerMessage(`Đã chuyển sang dự án: ${proj.videoTitle}`, "success");
                      }}
                      className={`group p-2 rounded cursor-pointer transition-all border flex items-center justify-between ${
                        isActive
                          ? "bg-amber-500/15 border-amber-500/35 text-white font-bold"
                          : "bg-white/5 border-transparent hover:border-white/10 text-white/70 hover:text-white"
                      }`}
                    >
                      <div className="flex flex-col truncate pr-2">
                        <span className="text-[11px] truncate leading-tight">{proj.videoTitle}</span>
                        <span className="text-[9px] text-white/30 font-medium">
                          {proj.timeline?.length || 0} Phân cảnh • {proj.style}
                        </span>
                      </div>
                      <button
                        onClick={(e) => handleDeleteHistory(proj.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition-all cursor-pointer"
                        title="Xóa kịch bản lưu trữ"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section API Key Overrider */}
          <div className="border-t border-white/5 pt-3.5 relative">
            <button
              onClick={() => setShowApiKeyPopover(!showApiKeyPopover)}
              className="w-full py-2 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[10px] rounded uppercase tracking-widest font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95"
            >
              <Key className="w-3 h-3 text-amber-500" />
              API KEY OVERRIDE
            </button>

            {showApiKeyPopover && (
              <div className="absolute bottom-11 left-0 right-0 z-50 bg-[#222225] border border-white/15 rounded p-3 shadow-2xl animate-fade-in text-xs">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-[10px] text-amber-400 tracking-wider">CÀI ĐẶT GEMINI CLOUD KEY</span>
                  <X className="w-3.5 h-3.5 cursor-pointer text-white/40 hover:text-white" onClick={() => setShowApiKeyPopover(false)} />
                </div>
                <p className="text-[10px] text-white/50 leading-normal mb-2.5">
                  Tùy chỉnh Key riêng để bypass hàng chờ hoặc phát triển độc lập bảo mật tuyệt đối.
                </p>
                <input
                  type="password"
                  value={customApiKey}
                  placeholder="AIzaSy..."
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  className="w-full bg-[#111] border border-white/10 rounded px-2 py-1 text-xs text-amber-300 focus:outline-none mb-2"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    onClick={() => handleSaveApiKey("")}
                    className="px-2 py-1 bg-white/5 hover:bg-neutral-800 text-[10px] uppercase rounded font-bold"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => handleSaveApiKey(customApiKey)}
                    className="px-2 py-1 bg-amber-500 text-black text-[10px] uppercase rounded font-extrabold"
                  >
                    Lưu Lại
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT PANEL: MAIN VISUAL & TIMELINE WORKSPACE */}
        <section
          id="main-workspace"
          className="flex-1 bg-[#1C1C1F] p-6 lg:p-8 flex flex-col space-y-6 overflow-y-auto select-text"
        >
          {activeProject ? (
            <>
              {/* Project Title Header Banner */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-white/5 pb-4.5 gap-4">
                <div className="flex flex-col">
                  <span className="text-[10px] text-amber-500 font-mono tracking-widest uppercase font-extrabold">
                    HỒ SƠ KHỞI TẠO AI HOÀN CHỈNH
                  </span>
                  <h2 className="text-2xl lg:text-3xl font-light tracking-tight text-white mt-0.5 uppercase">
                    {activeProject.videoTitle}
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] text-white/40 font-mono mt-1">
                    <span>ID: {activeProject.id}</span>
                    <span>•</span>
                    <span>Tạo lúc: {new Date(activeProject.createdAt).toLocaleTimeString()} {new Date(activeProject.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Integration Export Engines */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={copyMarkdownToClipboard}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-[11px] text-white/80 hover:text-white border border-white/5 transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                    title="Sao chép kịch bản Markdown nhanh"
                  >
                    {copiedText === "markdown" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-400" />}
                    <span>Sao chép Markdown</span>
                  </button>

                  <button
                    onClick={downloadMarkdownFile}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-[11px] text-white/80 hover:text-white border border-white/5 transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                    title="Tải kịch bản .MD về thiết bị"
                  >
                    <Download className="w-3 h-3 text-amber-400" />
                    <span>Lưu file .MD</span>
                  </button>

                  <button
                    onClick={exportFullProjectAsJSON}
                    className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                    title="Xuất dự án .JSON chứa đủ cấu trúc và ảnh base64 đã sinh"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Xuất file .JSON</span>
                  </button>
                </div>
              </div>

              {/* TWO-STAGE PILLars: FILM ELEMENTS (1. CHARACTERS, 2. LOCATIONS, 3. PROPS) */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold tracking-[0.3em] uppercase text-white/45">
                    THÀNH PHẦN PHIM ĐỒNG NHẤT (CORE ELEMENTS)
                  </h4>
                  <div className="flex items-center gap-1 text-[10px] text-amber-400 font-mono bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                    <Sparkles className="w-3 h-3" />
                    <span>Consistent Character Reference Active</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  
                  {/* CHARACTER BLOCK WITH 2-PANEL SHEET ILLUSTRATION */}
                  <div className="bg-[#141416] p-4 rounded border border-white/5 flex flex-col space-y-3">
                    <div className="flex justify-between items-center bg-white/3 px-2 py-1 rounded">
                      <span className="text-xs font-extrabold tracking-wide text-amber-400">NHÂN VẬT CHÍNH (CHARACTER)</span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-amber-500 text-black rounded font-bold uppercase">Locked Trait</span>
                    </div>

                    {activeProject.elements.characters && activeProject.elements.characters.length > 0 ? (
                      activeProject.elements.characters.map((char: FilmCharacter, idx: number) => (
                        <div key={idx} className="flex flex-col space-y-2.5">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-extrabold text-white">{char.name} <code className="text-[9px] text-amber-500 bg-amber-500/10 px-1 py-0.2 rounded font-mono">{char.code}</code></span>
                          </div>

                          {/* 2-panel structural splitsheet placeholder */}
                          <div className="char-sheet-split border border-white/10 relative group overflow-hidden bg-neutral-900 rounded-sm">
                            {char.image ? (
                              <img src={char.image} alt={char.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="grid grid-cols-2 h-full w-full divide-x divide-white/5 text-[9px] text-white/30 text-center font-mono">
                                <div className="flex flex-col items-center justify-center p-1 bg-white/1">
                                  <Camera className="w-4 h-4 mb-1 text-white/20" />
                                  <span>Portrait Close-up</span>
                                </div>
                                <div className="flex flex-col items-center justify-center p-1 bg-white/2">
                                  <Film className="w-4 h-4 mb-1 text-white/20" />
                                  <span>Full-body Stance</span>
                                </div>
                              </div>
                            )}

                            {/* Hover panel trigger */}
                            <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 text-center text-[10px]">
                              <p className="text-white/60 mb-2 leading-relaxed text-[9px] px-1 line-clamp-2">
                                {char.prompt_tao_anh_2_panel}
                              </p>
                              <button
                                disabled={char.isGenerating}
                                onClick={() => handleGenerateElementImage("characters", idx)}
                                className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-black font-extrabold text-[9px] uppercase rounded-sm transition-all cursor-pointer"
                              >
                                {char.isGenerating ? "Đang phác..." : "Vẽ Element Base64"}
                              </button>
                            </div>

                            {char.isGenerating && (
                              <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-xs text-amber-400 font-mono">
                                <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-1"></div>
                                <span className="animate-pulse">DRAWING...</span>
                              </div>
                            )}
                          </div>

                          <p className="text-[10px] text-white/50 italic leading-relaxed bg-[#1c1c1f] p-2 rounded">
                            {char.description}
                          </p>
                        </div>
                      ))
                    ) : (
                      <span className="text-[11px] text-white/30 italic">Không tìm thấy thực thể nhân vật</span>
                    )}
                  </div>

                  {/* LOCATION BLOCK */}
                  <div className="bg-[#141416] p-4 rounded border border-white/5 flex flex-col space-y-3">
                    <div className="flex justify-between items-center bg-white/3 px-2 py-1 rounded">
                      <span className="text-xs font-extrabold tracking-wide text-amber-400">BỐI CẢNH NỀN (LOCATION)</span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-neutral-850 border border-white/10 text-white/60 rounded font-bold uppercase font-mono">Scenery</span>
                    </div>

                    {activeProject.elements.locations && activeProject.elements.locations.length > 0 ? (
                      activeProject.elements.locations.map((loc: FilmLocation, idx: number) => (
                        <div key={idx} className="flex flex-col space-y-2.5">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-extrabold text-white">{loc.name} <code className="text-[9px] text-amber-500 bg-amber-500/10 px-1 py-0.2 rounded font-mono">{loc.code}</code></span>
                          </div>

                          {/* Landscape visual map placeholder */}
                          <div className="h-[120px] bg-neutral-900 border border-white/10 relative group bg-gradient-to-br from-blue-900/10 to-indigo-900/15 rounded-sm overflow-hidden flex items-center justify-center">
                            {loc.image ? (
                              <img src={loc.image} alt={loc.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center text-center text-[10px] text-white/30 p-2 font-mono">
                                <Paintbrush className="w-5 h-5 mb-1.5 text-white/20" />
                                <span>Scenery Base Artwork</span>
                              </div>
                            )}

                            {/* Hover over */}
                            <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 text-center text-[10px]">
                              <p className="text-white/60 mb-2 leading-relaxed text-[9px] px-1 line-clamp-2">
                                {loc.prompt_tao_anh}
                              </p>
                              <button
                                disabled={loc.isGenerating}
                                onClick={() => handleGenerateElementImage("locations", idx)}
                                className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-black font-extrabold text-[9px] uppercase rounded-sm transition-all cursor-pointer"
                              >
                                {loc.isGenerating ? "Đang phác..." : "Vẽ Scenery Base64"}
                              </button>
                            </div>

                            {loc.isGenerating && (
                              <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-xs text-amber-400 font-mono">
                                <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-1"></div>
                                <span className="animate-pulse font-bold text-[9px] uppercase tracking-wider">Painting...</span>
                              </div>
                            )}
                          </div>

                          <p className="text-[10px] text-white/50 italic leading-relaxed bg-[#1c1c1f] p-2 rounded">
                            {loc.description}
                          </p>
                        </div>
                      ))
                    ) : (
                      <span className="text-[11px] text-white/30 italic font-medium">Bối cảnh đa hướng tự do</span>
                    )}
                  </div>

                  {/* PROPS SYMBOLS BLOCK */}
                  <div className="bg-[#141416] p-4 rounded border border-white/5 flex flex-col space-y-3">
                    <div className="flex justify-between items-center bg-white/3 px-2 py-1 rounded">
                      <span className="text-xs font-extrabold tracking-wide text-amber-400">ĐẠO CỤ BIỂU TƯỢNG (PROP)</span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-neutral-850 border border-white/10 text-white/60 rounded font-bold uppercase font-mono">Graphic</span>
                    </div>

                    {activeProject.elements.props && activeProject.elements.props.length > 0 ? (
                      activeProject.elements.props.map((p: FilmProp, idx: number) => (
                        <div key={idx} className="flex flex-col space-y-2.5">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-extrabold text-white">{p.name} <code className="text-[9px] text-amber-500 bg-amber-500/10 px-1 py-0.2 rounded font-mono">{p.code}</code></span>
                          </div>

                          <div className="h-[120px] bg-neutral-900 border border-white/10 relative group bg-gradient-to-tr from-rose-900/10 to-amber-900/10 rounded-sm overflow-hidden flex items-center justify-center">
                            {p.image ? (
                              <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center text-center text-[10px] text-white/30 p-2 font-mono">
                                <Sparkles className="w-5 h-5 mb-1.5 text-white/20" />
                                <span>Symbolic Layout Illustration</span>
                              </div>
                            )}

                            {/* Hover override */}
                            <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 text-center text-[10px]">
                              <p className="text-white/60 mb-2 leading-relaxed text-[9px] px-1 line-clamp-2">
                                {p.prompt_tao_anh}
                              </p>
                              <button
                                disabled={p.isGenerating}
                                onClick={() => handleGenerateElementImage("props", idx)}
                                className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-black font-extrabold text-[9px] uppercase rounded-sm transition-all cursor-pointer"
                              >
                                {p.isGenerating ? "Đang phác..." : "Vẽ Đạo Cụ Base64"}
                              </button>
                            </div>

                            {p.isGenerating && (
                              <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-xs text-amber-400 font-mono">
                                <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-1"></div>
                                <span className="animate-pulse">ENGRAVING...</span>
                              </div>
                            )}
                          </div>

                          <p className="text-[10px] text-white/50 italic leading-relaxed bg-[#1c1c1f] p-2 rounded">
                            {p.description}
                          </p>
                        </div>
                      ))
                    ) : (
                      <span className="text-[11px] text-white/30 italic">Không có đạo cụ biểu trưng đặc biệt</span>
                    )}
                  </div>

                </div>
              </div>

              {/* TIMELINE OF STORYBOARD TILES WITH IN-CONTEXT STYLE INHERITANCE */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold tracking-[0.3em] uppercase text-white/45">
                    DÒNG THỜI GIAN PHÂN CẢNH CHI TIẾT (STORYBOARD TIMELINE)
                  </h4>
                  <span className="text-[10px] text-white/35 font-mono">Chế độ hiển thị: Hoành tráng / Studio Grid</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-6 pb-12">
                  {activeProject.timeline && activeProject.timeline.length > 0 ? (
                    activeProject.timeline.map((scene: StoryboardScene, sIdx: number) => {
                      // Check which elements in this scene have existing reference images to demonstrate logic flow
                      const referencesFound = (scene.ma_tham_chieu_elements || []).filter((code) => {
                        const hasChar = activeProject.elements.characters.some((c) => c.code === code && c.image);
                        const hasLoc = activeProject.elements.locations.some((l) => l.code === code && l.image);
                        const hasProp = activeProject.elements.props.some((p) => p.code === code && p.image);
                        return hasChar || hasLoc || hasProp;
                      });

                      return (
                        <div
                          key={sIdx}
                          className="bg-[#222225] rounded border border-white/10 flex flex-col overflow-hidden transition-all hover:border-amber-500/20 shadow-inner group/scene"
                        >
                          {/* Visual Output Box */}
                          <div className="h-48 md:h-60 bg-neutral-900 relative flex items-center justify-center overflow-hidden">
                            {scene.image ? (
                              <img
                                src={scene.image}
                                alt={`Scene ${scene.so_phan_canh}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 bg-gradient-to-b from-[#222]/50 to-[#111]/80 select-none">
                                <Camera className="w-10 h-10 mb-2.5 text-white/20" />
                                <span className="text-[10px] text-white/40 tracking-wider font-extrabold uppercase mb-1">
                                  CHƯA CÓ HÌNH ẢNH MINH HỌA PHÂN CẢNH
                                </span>
                                <p className="text-[9px] text-white/35 max-w-sm leading-normal">
                                  Hệ thống sẽ lấy tự động các tệp ảnh Element (Nhân vật, Địa điểm) làm tham chiếu bối cảnh nguồn!
                                </p>
                              </div>
                            )}

                            {/* Sticky Header info on visual frame */}
                            <div className="absolute top-3 left-3 px-2 py-0.5 bg-black/75 border border-white/10 rounded-sm text-[10px] font-extrabold text-amber-400 tracking-wider font-mono">
                              CẢNH {scene.so_phan_canh} / {scene.thoi_luong}
                            </div>

                            {/* Indicator of resolved references */}
                            {referencesFound.length > 0 && (
                              <div className="absolute top-3 right-3 px-2 py-0.5 bg-emerald-950/95 border border-emerald-500/50 rounded-sm text-[9px] text-emerald-300 font-mono flex items-center gap-1.5 shadow-md">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                <span>Ref Active: {referencesFound.join(", ")}</span>
                              </div>
                            )}

                            {/* Floating control buttons inside visual frame */}
                            <div className="absolute inset-0 bg-black/75 opacity-0 group-hover/scene:opacity-100 transition-opacity flex flex-col items-center justify-center p-3 text-center">
                              <p className="text-[9px] text-white/70 italic max-w-md mb-3 line-clamp-3 leading-normal">
                                {scene.mo_ta_hinh_anh_ai_prompt}
                              </p>
                              <button
                                disabled={scene.isGenerating}
                                onClick={() => handleGenerateSceneImage(sIdx)}
                                className={`px-4 py-2 bg-[#f59e0b] hover:bg-amber-600 text-black font-extrabold text-xs uppercase rounded transition-transform active:scale-95 cursor-pointer shadow-lg flex items-center gap-1 ${
                                  scene.isGenerating ? "opacity-50 cursor-not-allowed animate-pulse" : ""
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                {scene.isGenerating ? "Đang phác..." : "Vẽ cảnh đồng nhất (Use Refs)"}
                              </button>
                            </div>

                            {scene.isGenerating && (
                              <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center text-xs text-amber-400 font-mono">
                                <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                                <span className="animate-pulse uppercase tracking-widest font-extrabold">Two-Stage Render running...</span>
                                <span className="text-[8px] text-white/50 mt-1 max-w-xs text-center pr-2">Injecting character reference streams into Gemini models...</span>
                              </div>
                            )}
                          </div>

                          {/* Technical breakdowns and layout texts */}
                          <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                            <div className="space-y-2">
                              {/* Camera Type & Tags */}
                              <div className="flex flex-wrap items-center justify-between">
                                <span className="text-[10px] text-amber-500 font-mono font-bold uppercase tracking-wider bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/15">
                                  🎬 LỐP QUAY: {scene.goc_quay}
                                </span>
                                <div className="flex gap-1">
                                  {scene.ma_tham_chieu_elements.map((el, elIdx) => (
                                    <span
                                      key={elIdx}
                                      className="text-[8px] tracking-wide bg-white/5 px-1 py-0.2 rounded text-white/60 font-mono"
                                    >
                                      {el}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {/* Story acts description */}
                              <div className="text-xs leading-relaxed text-white/95">
                                <strong className="text-white/40 block text-[9px] uppercase tracking-wider mb-0.5">VẬN ĐỘNG & DIỄN XUẤT:</strong>
                                {scene.hanh_dong}
                              </div>

                              {/* Audio sound acts script */}
                              <div className="text-xs leading-relaxed text-slate-300 bg-white/2 p-2 rounded-xs border border-white/5">
                                <strong className="text-white/40 block text-[9px] uppercase tracking-wider mb-0.5">ÂM THANH / DIALOGUE / SFX:</strong>
                                {scene.audio}
                              </div>
                            </div>

                            {/* Section showing deep script prompts for text conversion to movie editors */}
                            <div className="border-t border-white/5 pt-3 mt-2 space-y-2">
                              {/* Copied scene script logic */}
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] text-white/40 uppercase tracking-widest font-bold">AI VIDEO MOTION PROMPT (CINEMATICS)</span>
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(scene.ai_video_prompt);
                                    setCopiedSceneIndex(sIdx);
                                    triggerMessage(`Đã copy prompt video phong cách phân cảnh ${scene.so_phan_canh}`, "success");
                                    setTimeout(() => setCopiedSceneIndex(null), 2000);
                                  }}
                                  className="text-[9px] text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  {copiedSceneIndex === sIdx ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                                  <span>{copiedSceneIndex === sIdx ? "Copied" : "Copy Prompt Video"}</span>
                                </button>
                              </div>

                              <pre className="text-[9px] text-white/50 font-mono bg-black/40 p-2 rounded max-h-16 overflow-y-auto whitespace-pre-wrap select-all leading-normal">
                                {scene.ai_video_prompt}
                              </pre>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="col-span-2 text-center py-12 border border-dashed border-white/10 rounded">
                      <span className="text-xs text-white/30 italic">Lỗi nạp định dạng thời gian. Vui lòng bấm GENERATE hoặc RESET kịch bản.</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            // EMBELLISHED HERO / WELCOME PREEMPTIVE SCREEN WITH DIRECT INTRO INFO
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 lg:p-12 border-2 border-dashed border-white/10 rounded-lg max-w-4xl mx-auto my-auto space-y-6">
              <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/25">
                <Sparkles className="w-8 h-8 text-amber-500 fill-amber-500/5 animate-pulse" />
              </div>

              <div className="space-y-2">
                <h2 className="text-3xl font-light tracking-tight text-white uppercase sm:text-4xl">
                  TRÌNH CHỈNH BIÊN KỊCH BẢN PHÂN CẢNH
                </h2>
                <p className="text-sm text-white/50 max-w-xl mx-auto leading-relaxed">
                  Bắt đầu tạo kịch bản chuyên nghiệp với mô hình biên kịch hai giai đoạn khép kín đầu tiên. Khóa chặt nét cấu hình nhân vật (Consistent Portraits), tự động chia timeline cảnh phim và kết xuất thành phẩm dưới dạng JSON và Markdown hoàn hảo.
                </p>
              </div>

              {/* Grid of Starter presets for easy start */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full pt-4">
                {PRESETS.map((p, index) => (
                  <div
                    key={index}
                    onClick={() => {
                      handleSelectPreset(p);
                      handleGenerateScript();
                    }}
                    className="bg-[#1A1A1C] hover:bg-[#232326] border border-white/5 hover:border-amber-500/30 rounded-lg p-5 text-left transition-all cursor-pointer group active:scale-95"
                  >
                    <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider block mb-1">
                      Mẫu {index + 1}
                    </span>
                    <h4 className="text-xs font-extrabold text-white group-hover:text-amber-400 transition-colors">
                      {p.title}
                    </h4>
                    <p className="text-[10px] text-white/45 mt-2 line-clamp-3 leading-normal">
                      {p.idea}
                    </p>
                    <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[9px] text-white/30 font-mono">
                      <span>Style: {p.style}</span>
                      <ChevronRight className="w-3 h-3 text-white/30 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Direct JSON input container on drag or select */}
              <div className="text-xs text-white/35 pt-4">
                <span>Hoặc kéo thả tệp tin kịch bản <strong className="text-amber-500/70 font-mono font-bold">.JSON</strong> đã xuất trước đây vào cửa sổ này để tái khôi phục lập tức !</span>
              </div>
            </div>
          )}

        </section>
      </main>

      {/* 3. Footer Bar đầy đủ các hệ thống an toàn */}
      <footer
        id="app-footer"
        className="h-12 bg-[#141416] border-t border-white/10 px-6 flex items-center justify-between text-[10px] text-white/30 uppercase tracking-[0.2em] shrink-0"
      >
        <div>
          Phục hồi ngoại tuyến: <span className="text-emerald-500 font-bold">ĐÃ KÍCH HOẠT (SafeLocalStorage)</span>
        </div>
        <div className="hidden sm:inline">
          © 2026 AI STORYBOARD STUDIO • POWERED BY GEMINI 3.5 FLASH
        </div>
        <div>
          Trạng thái AI Pipeline: <span className="text-amber-500 font-bold">Sẵn sàng</span>
        </div>
      </footer>
    </div>
  );
}
