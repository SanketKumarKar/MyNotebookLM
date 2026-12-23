import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the bearer token from localStorage on every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem("mnl_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export type User = {
  user_id: string;
  email?: string;
  tier: "basic" | "pro";
  created_at: string;
  document_count: number;
  is_pro: boolean;
};

export type SubscriptionStatus = {
  tier: "basic" | "pro";
  is_pro: boolean;
  document_count: number;
  max_documents: number;
  can_use_graph: boolean;
  can_use_mem0: boolean;
  features: string[];
};

export type ChatRequest = {
  query: string;
  user_id?: string;
  subject_filter?: string;
  chat_history?: Array<{ role: string; content: string }>;
};

export type ChatResponse = {
  answer: string;
  sources: Array<{ file: string; page: string; preview: string }>;
  intent: string;
  graph_used: boolean;
};

export type UploadResponse = {
  files_processed: number;
  chunks_created: number;
  concepts_extracted: number;
  relationships_created: number;
  vectors_stored: number;
  tier: string;
  graph_enabled: boolean;
  chunk_strategy?: string;
};

export type DocumentItem = {
  id: number;
  user_id: string;
  filename: string;
  uploaded_at: string;
  chunk_count: number;
};

// ---------- Auth ----------
export async function register(data: {
  user_id: string;
  email?: string;
  tier?: "basic" | "pro";
  password: string;
}): Promise<User> {
  const res = await api.post<User>("/auth/register", data);
  return res.data;
}

export async function login(data: {
  user_id: string;
  password: string;
}): Promise<{ access_token: string; token_type: string; user: User }> {
  const res = await api.post<{ access_token: string; token_type: string; user: User }>(
    "/auth/login",
    data
  );
  return res.data;
}

export async function getMe(): Promise<User> {
  const res = await api.get<User>("/auth/me");
  return res.data;
}

export async function upgradePro(): Promise<User> {
  const res = await api.post<User>("/auth/upgrade-pro");
  return res.data;
}

export async function getSubscription(): Promise<SubscriptionStatus> {
  const res = await api.get<SubscriptionStatus>("/auth/subscription");
  return res.data;
}

export async function saveSettings(data: {
  user_id?: string;
  openai_api_key?: string;
  anthropic_api_key?: string;
  mistral_api_key?: string;
  neo4j_uri?: string;
  neo4j_username?: string;
  neo4j_password?: string;
}): Promise<{ status: string; message: string; received_keys: Record<string, boolean> }> {
  const res = await api.post("/auth/settings", data);
  return res.data;
}

// ---------- Chat ----------
export async function chat(data: ChatRequest): Promise<ChatResponse> {
  const res = await api.post<ChatResponse>("/chat", data);
  return res.data;
}

// ---------- Upload ----------
export async function uploadFiles(
  files: File[],
  user_id: string
): Promise<UploadResponse> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  formData.append("user_id", user_id);

  const res = await api.post<UploadResponse>("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function listDocuments(): Promise<DocumentItem[]> {
  const res = await api.get<DocumentItem[]>("/upload/documents");
  return res.data;
}

// ---------- Health ----------
export async function health() {
  const res = await api.get("/health");
  return res.data;
}
