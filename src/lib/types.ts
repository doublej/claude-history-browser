export type Framework =
	| 'sveltekit' | 'svelte' | 'next' | 'nuxt' | 'astro' | 'remix' | 'vite' | 'react' | 'vue' | 'angular'
	| 'express' | 'fastify' | 'hono' | 'elysia'
	| 'fastapi' | 'flask' | 'django' | 'streamlit'
	| 'tauri' | 'electron'
	| 'unknown';

export type GitStatus = 'clean' | 'dirty' | 'no-repo' | 'error';

export interface Project {
	id: string;
	name: string;
	path: string;
	conversationCount: number;
	lastActivity: Date;
	// From project-index (optional enrichment)
	description?: string;
	type?: 'node' | 'python' | 'rust' | 'go';
	framework?: Framework;
	runner?: 'bun' | 'npm' | 'yarn' | 'pnpm' | 'uv';
	git?: GitStatus;
	gitBranch?: string;
	scripts?: Record<string, string>;
	devCommand?: string;
}

export interface ConversationSummary {
	id: string;
	sessionId: string;
	summary: string;
	timestamp: Date;
	messageCount: number;
	projectId: string;
}

export interface ToolCall {
	id: string;
	name: string;
	input: Record<string, unknown>;
}

export interface ToolResult {
	toolUseId: string;
	content: string;
	isError: boolean;
}

export interface Message {
	uuid: string;
	parentUuid: string | null;
	type: 'user' | 'assistant' | 'summary' | 'file-history-snapshot';
	content: string;
	timestamp: Date;
	model?: string;
	tokenUsage?: {
		input: number;
		output: number;
	};
	cwd?: string;
	gitBranch?: string;
	toolCalls?: ToolCall[];
	toolResults?: ToolResult[];
}

export interface Conversation {
	id: string;
	sessionId: string;
	summaries: string[];
	messages: Message[];
	cwd: string;
	startTime: Date;
	endTime: Date;
}
