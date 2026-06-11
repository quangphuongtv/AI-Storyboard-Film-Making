export interface FilmCharacter {
  name: string;
  code: string;
  description: string;
  prompt_tao_anh_2_panel: string;
  image?: string; // base64 generated character face map sheet
  isGenerating?: boolean;
}

export interface FilmLocation {
  name: string;
  code: string;
  description: string;
  prompt_tao_anh: string;
  image?: string; // base64 generated scenery illustration
  isGenerating?: boolean;
}

export interface FilmProp {
  name: string;
  code: string;
  description: string;
  prompt_tao_anh: string;
  image?: string; // base64 generated prop layout
  isGenerating?: boolean;
}

export interface FilmElements {
  characters: FilmCharacter[];
  locations: FilmLocation[];
  props: FilmProp[];
}

export interface StoryboardScene {
  so_phan_canh: number;
  thoi_luong: string;
  ma_tham_chieu_elements: string[];
  hanh_dong: string;
  goc_quay: string;
  audio: string;
  mo_ta_hinh_anh_ai_prompt: string;
  ai_video_prompt: string;
  image?: string; // base64 generated storyboard scene
  isGenerating?: boolean;
}

export interface VideoProject {
  id: string;
  videoTitle: string;
  createdAt: string;
  idea: string;
  style: string;
  tone: string;
  sceneCount: string;
  aspect: string;
  language: string;
  elements: FilmElements;
  timeline: StoryboardScene[];
}
