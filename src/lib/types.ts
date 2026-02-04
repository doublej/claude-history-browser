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

export interface SessionTokenStats {
	session_id: string;
	summary?: string;
	timestamp: Date;
	total_input_tokens: number;
	total_output_tokens: number;
	total_cache_creation_tokens: number;
	total_cache_read_tokens: number;
	total_tokens: number;
	message_count: number;
}

export interface ProjectTokenStats {
	project_id: string;
	project_name: string;
	project_path: string;
	total_input_tokens: number;
	total_output_tokens: number;
	total_cache_creation_tokens: number;
	total_cache_read_tokens: number;
	total_tokens: number;
	message_count: number;
	session_count: number;
	sessions: SessionTokenStats[];
}

export interface GlobalStatsSummary {
	total_projects: number;
	total_sessions: number;
	total_messages: number;
	total_input_tokens: number;
	total_output_tokens: number;
	total_cache_creation_tokens: number;
	total_cache_read_tokens: number;
	total_tokens: number;
	top_projects: ProjectTokenStats[];
}

export interface MonthlyStats {
	period: string;
	period_label: string;
	start_date: string;
	end_date: string;
	total_tokens: number;
	input_tokens: number;
	output_tokens: number;
	cache_creation_tokens: number;
	cache_read_tokens: number;
	sessions: number;
	messages: number;
}

export interface WeeklyStats {
	period: string;
	period_label: string;
	start_date: string;
	end_date: string;
	total_tokens: number;
	input_tokens: number;
	output_tokens: number;
	cache_creation_tokens: number;
	cache_read_tokens: number;
	sessions: number;
	messages: number;
}

export type TokenAttributionCategory = 'skills' | 'agents' | 'commands' | 'mcps' | 'other';

export interface TokenAttributionTotals {
	input_tokens: number;
	output_tokens: number;
	total_tokens: number;
	messages: number;
}

export interface TokenAttributionItem extends TokenAttributionTotals {
	name: string;
}

export interface TokenAttributionSummary {
	start_date: string;
	end_date: string;
	range: 'current_week' | 'last_week' | 'all_time' | 'custom';
	timezone: string;
	project_id?: string;
	categories: Record<TokenAttributionCategory, TokenAttributionTotals>;
	top_skills: TokenAttributionItem[];
	top_agents: TokenAttributionItem[];
	top_commands: TokenAttributionItem[];
	top_mcps: TokenAttributionItem[];
}

export interface HourlyUsageBucket {
	hour_start: string;
	label: string;
	all_tokens: number;
	non_sonnet_tokens: number;
	sonnet_tokens: number;
}

export interface HourlyUsageSummary {
	start_date: string;
	end_date: string;
	timezone: string;
	hours: HourlyUsageBucket[];
	totals: {
		all_tokens: number;
		non_sonnet_tokens: number;
		sonnet_tokens: number;
	};
	inferred_limit_non_sonnet?: number;
	last_completed_week_start?: string;
	last_completed_week_end?: string;
}
