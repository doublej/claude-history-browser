import { readdir, readFile, stat } from 'fs/promises';
import { join } from 'path';
import type { Project, ConversationSummary, Conversation, Message, ToolCall, ToolResult, Framework, GitStatus } from '$lib/types';

const CLAUDE_PROJECTS_PATH = process.env.HOME + '/.claude/projects';
const PROJECT_INDEX_URL = process.env.PROJECT_INDEX_URL || 'http://localhost:5180';

interface ProjectIndexProject {
	name: string;
	path: string;
	relativePath: string;
	description?: string;
	type?: string;
	framework?: Framework;
	modifiedAt: string;
	scripts?: Record<string, string>;
	devCommand?: string;
	runner?: 'bun' | 'npm' | 'yarn' | 'pnpm' | 'uv';
	git?: GitStatus;
	gitBranch?: string;
}

interface ProjectIndexResponse {
	baseDir: string;
	scannedAt: string;
	projects: ProjectIndexProject[];
}

async function fetchProjectIndex(): Promise<Map<string, ProjectIndexProject>> {
	const map = new Map<string, ProjectIndexProject>();
	try {
		const res = await fetch(`${PROJECT_INDEX_URL}/api/projects`);
		if (!res.ok) return map;
		const data: ProjectIndexResponse = await res.json();
		for (const p of data.projects) {
			map.set(p.path, p);
		}
	} catch {
		// project-index not running, skip enrichment
	}
	return map;
}

interface ContentBlock {
	type: string;
	text?: string;
	id?: string;
	name?: string;
	input?: Record<string, unknown>;
	tool_use_id?: string;
	content?: string;
	is_error?: boolean;
}

interface RawEntry {
	type: string;
	summary?: string;
	leafUuid?: string;
	uuid?: string;
	parentUuid?: string | null;
	timestamp?: string;
	sessionId?: string;
	cwd?: string;
	gitBranch?: string;
	message?: {
		role?: string;
		content?: string | ContentBlock[];
		model?: string;
		usage?: {
			input_tokens?: number;
			output_tokens?: number;
		};
	};
}

function decodeProjectName(encoded: string): string {
	return encoded.replace(/-/g, '/').replace(/^\//, '');
}

function getProjectDisplayName(path: string): string {
	const parts = path.split('/');
	return parts.slice(-2).join('/') || path;
}

export async function getProjects(): Promise<Project[]> {
	const [entries, projectIndex] = await Promise.all([
		readdir(CLAUDE_PROJECTS_PATH),
		fetchProjectIndex()
	]);
	const projects: Project[] = [];

	for (const entry of entries) {
		const projectPath = join(CLAUDE_PROJECTS_PATH, entry);
		const stats = await stat(projectPath);

		if (stats.isDirectory()) {
			const files = await readdir(projectPath);
			const jsonlFiles = files.filter(
				(f) => f.endsWith('.jsonl') && !f.startsWith('agent-')
			);

			let lastActivity = new Date(0);
			for (const file of jsonlFiles.slice(0, 5)) {
				const fileStat = await stat(join(projectPath, file));
				if (fileStat.mtime > lastActivity) {
					lastActivity = fileStat.mtime;
				}
			}

			const decodedPath = decodeProjectName(entry);
			const indexed = projectIndex.get(decodedPath);

			projects.push({
				id: entry,
				name: getProjectDisplayName(decodedPath),
				path: decodedPath,
				conversationCount: jsonlFiles.length,
				lastActivity,
				// Enrichment from project-index
				description: indexed?.description,
				type: indexed?.type as Project['type'],
				framework: indexed?.framework,
				runner: indexed?.runner,
				git: indexed?.git,
				gitBranch: indexed?.gitBranch,
				scripts: indexed?.scripts,
				devCommand: indexed?.devCommand
			});
		}
	}

	return projects.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
}

export async function getConversations(projectId: string): Promise<ConversationSummary[]> {
	const projectPath = join(CLAUDE_PROJECTS_PATH, projectId);
	const files = await readdir(projectPath);
	const jsonlFiles = files.filter(
		(f) => f.endsWith('.jsonl') && !f.startsWith('agent-')
	);

	const conversations: ConversationSummary[] = [];

	for (const file of jsonlFiles) {
		const filePath = join(projectPath, file);
		const content = await readFile(filePath, 'utf-8');
		const lines = content.trim().split('\n').filter(Boolean);

		let summaries: string[] = [];
		let messageCount = 0;
		let firstTimestamp: Date | null = null;
		let lastTimestamp: Date | null = null;
		const sessionId = file.replace('.jsonl', '');

		for (const line of lines) {
			try {
				const entry: RawEntry = JSON.parse(line);

				if (entry.type === 'summary' && entry.summary) {
					summaries.push(entry.summary);
				}

				if ((entry.type === 'user' || entry.type === 'assistant') && entry.timestamp) {
					messageCount++;
					const ts = new Date(entry.timestamp);
					if (!firstTimestamp || ts < firstTimestamp) firstTimestamp = ts;
					if (!lastTimestamp || ts > lastTimestamp) lastTimestamp = ts;
				}
			} catch {
				// Skip malformed lines
			}
		}

		if (messageCount > 0) {
			conversations.push({
				id: sessionId,
				sessionId,
				summary: summaries[0] || 'Untitled conversation',
				timestamp: lastTimestamp || new Date(),
				messageCount,
				projectId
			});
		}
	}

	return conversations.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

function extractTextContent(message: RawEntry['message']): string {
	if (!message?.content) return '';

	if (typeof message.content === 'string') {
		return message.content;
	}

	if (Array.isArray(message.content)) {
		return message.content
			.filter((c): c is ContentBlock => c.type === 'text' && !!c.text)
			.map((c) => c.text!)
			.join('\n');
	}

	return '';
}

function extractToolCalls(message: RawEntry['message']): ToolCall[] {
	if (!message?.content || !Array.isArray(message.content)) return [];

	return message.content
		.filter((c): c is ContentBlock => c.type === 'tool_use' && !!c.name && !!c.id)
		.map((c) => ({
			id: c.id!,
			name: c.name!,
			input: c.input || {}
		}));
}

function extractToolResults(message: RawEntry['message']): ToolResult[] {
	if (!message?.content || !Array.isArray(message.content)) return [];

	return message.content
		.filter((c): c is ContentBlock => c.type === 'tool_result' && !!c.tool_use_id)
		.map((c) => ({
			toolUseId: c.tool_use_id!,
			content: c.content || '',
			isError: c.is_error || false
		}));
}

export async function getConversation(
	projectId: string,
	conversationId: string
): Promise<Conversation | null> {
	const filePath = join(CLAUDE_PROJECTS_PATH, projectId, `${conversationId}.jsonl`);

	try {
		const content = await readFile(filePath, 'utf-8');
		const lines = content.trim().split('\n').filter(Boolean);

		const summaries: string[] = [];
		const messages: Message[] = [];
		let cwd = '';
		let startTime: Date | null = null;
		let endTime: Date | null = null;

		for (const line of lines) {
			try {
				const entry: RawEntry = JSON.parse(line);

				if (entry.type === 'summary' && entry.summary) {
					summaries.push(entry.summary);
				}

				if (entry.type === 'user' || entry.type === 'assistant') {
					const textContent = extractTextContent(entry.message);
					const toolCalls = extractToolCalls(entry.message);
					const toolResults = extractToolResults(entry.message);

					// Skip if no content at all
					if (!textContent && toolCalls.length === 0 && toolResults.length === 0) continue;

					const ts = entry.timestamp ? new Date(entry.timestamp) : new Date();
					if (!startTime || ts < startTime) startTime = ts;
					if (!endTime || ts > endTime) endTime = ts;

					if (entry.cwd && !cwd) cwd = entry.cwd;

					messages.push({
						uuid: entry.uuid || crypto.randomUUID(),
						parentUuid: entry.parentUuid || null,
						type: entry.type as 'user' | 'assistant',
						content: textContent,
						timestamp: ts,
						model: entry.message?.model,
						tokenUsage: entry.message?.usage
							? {
									input: entry.message.usage.input_tokens || 0,
									output: entry.message.usage.output_tokens || 0
								}
							: undefined,
						cwd: entry.cwd,
						gitBranch: entry.gitBranch,
						toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
						toolResults: toolResults.length > 0 ? toolResults : undefined
					});
				}
			} catch {
				// Skip malformed lines
			}
		}

		return {
			id: conversationId,
			sessionId: conversationId,
			summaries,
			messages,
			cwd,
			startTime: startTime || new Date(),
			endTime: endTime || new Date()
		};
	} catch {
		return null;
	}
}

export async function searchConversations(
	query: string,
	limit = 50
): Promise<Array<ConversationSummary & { matchContext: string }>> {
	const projects = await getProjects();
	const results: Array<ConversationSummary & { matchContext: string }> = [];
	const lowerQuery = query.toLowerCase();

	for (const project of projects) {
		if (results.length >= limit) break;

		const projectPath = join(CLAUDE_PROJECTS_PATH, project.id);
		const files = await readdir(projectPath);
		const jsonlFiles = files.filter(
			(f) => f.endsWith('.jsonl') && !f.startsWith('agent-')
		);

		for (const file of jsonlFiles) {
			if (results.length >= limit) break;

			const filePath = join(projectPath, file);
			const content = await readFile(filePath, 'utf-8');

			if (!content.toLowerCase().includes(lowerQuery)) continue;

			const lines = content.trim().split('\n').filter(Boolean);
			let matchContext = '';
			let summaries: string[] = [];
			let messageCount = 0;
			let lastTimestamp: Date | null = null;

			for (const line of lines) {
				try {
					const entry: RawEntry = JSON.parse(line);

					if (entry.type === 'summary' && entry.summary) {
						summaries.push(entry.summary);
					}

					if (entry.type === 'user' || entry.type === 'assistant') {
						messageCount++;
						if (entry.timestamp) {
							const ts = new Date(entry.timestamp);
							if (!lastTimestamp || ts > lastTimestamp) lastTimestamp = ts;
						}

						const msgContent = extractTextContent(entry.message);
						if (msgContent.toLowerCase().includes(lowerQuery) && !matchContext) {
							const idx = msgContent.toLowerCase().indexOf(lowerQuery);
							const start = Math.max(0, idx - 50);
							const end = Math.min(msgContent.length, idx + query.length + 50);
							matchContext = '...' + msgContent.slice(start, end) + '...';
						}
					}
				} catch {
					// Skip
				}
			}

			if (matchContext && messageCount > 0) {
				results.push({
					id: file.replace('.jsonl', ''),
					sessionId: file.replace('.jsonl', ''),
					summary: summaries[0] || 'Untitled',
					timestamp: lastTimestamp || new Date(),
					messageCount,
					projectId: project.id,
					matchContext
				});
			}
		}
	}

	return results;
}
