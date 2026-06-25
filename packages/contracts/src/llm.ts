import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Load env vars from ~/.hermes/.env as fallback (for Hermes Agent integration)
function loadHermesEnv(): void {
  try {
    const envPath = join(homedir(), ".hermes", ".env");
    if (existsSync(envPath)) {
      const content = readFileSync(envPath, "utf-8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let value = trimmed.slice(eqIdx + 1).trim();
        // Remove surrounding quotes
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    }
  } catch {
    // Silently ignore if filesystem not available
  }
}

export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LLMProvider {
  chat(messages: Message[], options?: LLMOptions): Promise<string>;
}

// OpenAI-compatible provider (works with DeepSeek, OpenAI, Groq, etc.)
export class OpenAICompatibleProvider implements LLMProvider {
  private baseURL: string;
  private apiKey: string;
  private defaultModel: string;

  constructor(config: { baseURL: string; apiKey: string; defaultModel: string }) {
    this.baseURL = config.baseURL;
    this.apiKey = config.apiKey;
    this.defaultModel = config.defaultModel;
  }

  async chat(messages: Message[], options?: LLMOptions): Promise<string> {
    const model = options?.model || this.defaultModel;
    const maxTokens = options?.maxTokens || 1024;

    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature: options?.temperature ?? 0.3,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`LLM API error ${response.status}: ${err}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }
}

// Anthropic provider (kept for backward compatibility)
export class AnthropicProvider implements LLMProvider {
  private client: any;
  private defaultModel: string;

  constructor(config: { apiKey: string; defaultModel: string }) {
    this.defaultModel = config.defaultModel;
    this.client = null;
  }

  async chat(messages: Message[], options?: LLMOptions): Promise<string> {
    // Dynamic import — @anthropic-ai/sdk is optional; must be installed separately
    let Anthropic: any;
    try {
      const mod = await import("@anthropic-ai/sdk");
      Anthropic = mod.default || mod;
    } catch {
      throw new Error(
        "@anthropic-ai/sdk is not installed. Install it with: pnpm add @anthropic-ai/sdk",
      );
    }
    if (!this.client) {
      this.client = new Anthropic();
    }

    const systemMsg = messages.find((m) => m.role === "system");
    const userMsgs = messages.filter((m) => m.role !== "system");

    const response = await this.client.messages.create({
      model: options?.model || this.defaultModel,
      max_tokens: options?.maxTokens || 1024,
      system: systemMsg?.content,
      messages: userMsgs.map((m) => ({ role: "user", content: m.content })),
    });

    return response.content[0].text;
  }
}

// Auto-detect provider from environment
export function createProvider(): LLMProvider {
  loadHermesEnv();
  const provider = process.env.LLM_PROVIDER || "auto";

  if (
    provider === "deepseek" ||
    (provider === "auto" && process.env.DEEPSEEK_API_KEY)
  ) {
    return new OpenAICompatibleProvider({
      baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1",
      apiKey: process.env.DEEPSEEK_API_KEY!,
      defaultModel: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    });
  }

  if (
    provider === "openai" ||
    (provider === "auto" &&
      process.env.OPENAI_API_KEY &&
      !process.env.DEEPSEEK_API_KEY &&
      !process.env.ANTHROPIC_API_KEY)
  ) {
    return new OpenAICompatibleProvider({
      baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      apiKey: process.env.OPENAI_API_KEY!,
      defaultModel: process.env.OPENAI_MODEL || "gpt-4o",
    });
  }

  if (
    provider === "anthropic" ||
    (provider === "auto" && process.env.ANTHROPIC_API_KEY)
  ) {
    return new AnthropicProvider({
      apiKey: process.env.ANTHROPIC_API_KEY!,
      defaultModel:
        process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6",
    });
  }

  throw new Error(
    "No LLM provider configured. Set DEEPSEEK_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY.",
  );
}
