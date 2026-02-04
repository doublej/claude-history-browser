import { readdir, readFile, stat } from 'fs/promises';
import { join } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { Project, ConversationSummary, Conversation, Message, ToolCall, ToolResult, Framework, GitStatus, SessionTokenStats, ProjectTokenStats, GlobalStatsSummary, MonthlyStats, HourlyUsageSummary, TokenAttributionSummary, TokenAttributionTotals, TokenAttributionItem, TokenAttributionCategory } from '$lib/types';
import { getCachedConversation, setCachedConversation, getCachedProjects, setCachedProjects, getCachedGlobalStats, setCachedGlobalStats, getCachedProjectStats, setCachedProjectStats } from './cache';

const execFileAsync = promisify(execFile);

const CLAUDE_PROJECTS_PATH = process.env.HOME + '/.claude/projects';
const PROJECT_INDEX_URL = process.env.PROJECT_INDEX_URL || 'http://localhost:5180';
const BATCH_SIZE = 20;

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
	agentId?: string;
	cwd?: string;
	gitBranch?: string;
	message?: {
		role?: string;
		content?: string | ContentBlock[];
		model?: string;
		usage?: {
			input_tokens?: number;
			output_tokens?: number;
			cache_creation_input_tokens?: number;
			cache_read_input_tokens?: number;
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

function formatHourLabel(date: Date, timeZone: string): string {
	return date.toLocaleString('en-US', {
		timeZone,
		month: 'short',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false
	});
}

function emptyAttributionTotals(): TokenAttributionTotals {
	return {
		input_tokens: 0,
		output_tokens: 0,
		total_tokens: 0,
		messages: 0
	};
}

function addAttributionTotals(target: TokenAttributionTotals, usage?: { input_tokens?: number; output_tokens?: number }): void {
	const input = usage?.input_tokens || 0;
	const output = usage?.output_tokens || 0;
	target.input_tokens += input;
	target.output_tokens += output;
	target.total_tokens += input + output;
	target.messages += 1;
}

function truncateLabel(value: string, maxLength: number): string {
	if (value.length <= maxLength) return value;
	return `${value.slice(0, maxLength - 1)}…`;
}

async function processInBatches<T, R>(
	items: T[],
	fn: (item: T) => Promise<R>,
	batchSize = BATCH_SIZE
): Promise<R[]> {
	const results: R[] = [];
	for (let i = 0; i < items.length; i += batchSize) {
		const batch = items.slice(i, i + batchSize);
		results.push(...await Promise.all(batch.map(fn)));
	}
	return results;
}

export async function getProjects(): Promise<Project[]> {
	const cached = getCachedProjects();
	if (cached) return cached;

	const [entries, projectIndex] = await Promise.all([
		readdir(CLAUDE_PROJECTS_PATH),
		fetchProjectIndex()
	]);

	const processEntry = async (entry: string): Promise<Project | null> => {
		const projectPath = join(CLAUDE_PROJECTS_PATH, entry);
		const stats = await stat(projectPath);
		if (!stats.isDirectory()) return null;

		const files = await readdir(projectPath);
		const jsonlFiles = files.filter(
			(f) => f.endsWith('.jsonl') && !f.startsWith('agent-')
		);

		const fileStats = await Promise.all(
			jsonlFiles.slice(0, 5).map((f) => stat(join(projectPath, f)))
		);
		let lastActivity = new Date(0);
		for (const fs of fileStats) {
			if (fs.mtime > lastActivity) lastActivity = fs.mtime;
		}

		const decodedPath = decodeProjectName(entry);
		const indexed = projectIndex.get(decodedPath);

		return {
			id: entry,
			name: getProjectDisplayName(decodedPath),
			path: decodedPath,
			conversationCount: jsonlFiles.length,
			lastActivity,
			description: indexed?.description,
			type: indexed?.type as Project['type'],
			framework: indexed?.framework,
			runner: indexed?.runner,
			git: indexed?.git,
			gitBranch: indexed?.gitBranch,
			scripts: indexed?.scripts,
			devCommand: indexed?.devCommand
		};
	};

	const results = await processInBatches(entries, processEntry, 10);
	const projects = results.filter((p): p is Project => p !== null);
	projects.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());

	setCachedProjects(projects);
	return projects;
}

function parseSummaryFromLines(lines: string[]): {
	summary: string;
	messageCount: number;
	lastTimestamp: Date | null;
} {
	let summary = 'Untitled conversation';
	let messageCount = 0;
	let lastTimestamp: Date | null = null;

	for (const line of lines) {
		try {
			const entry: RawEntry = JSON.parse(line);

			if (entry.type === 'summary' && entry.summary && summary === 'Untitled conversation') {
				summary = entry.summary;
			}

			if ((entry.type === 'user' || entry.type === 'assistant') && entry.timestamp) {
				messageCount++;
				const ts = new Date(entry.timestamp);
				if (!lastTimestamp || ts > lastTimestamp) lastTimestamp = ts;
			}
		} catch {
			// Skip malformed lines
		}
	}

	return { summary, messageCount, lastTimestamp };
}

async function parseFileSummary(
	filePath: string,
	sessionId: string,
	projectId: string
): Promise<ConversationSummary | null> {
	const fileStat = await stat(filePath);
	const cached = getCachedConversation(filePath, fileStat.size, fileStat.mtimeMs);
	if (cached) return cached;

	const content = await readFile(filePath, 'utf-8');
	const allLines = content.trim().split('\n').filter(Boolean);

	// Smart extraction: first 10 + last 10 lines cover summary + recent activity
	let lines = allLines;
	if (allLines.length > 20) {
		const head = allLines.slice(0, 10);
		const tail = allLines.slice(-10);
		lines = [...head, ...tail];
	}

	const { summary, lastTimestamp } = parseSummaryFromLines(lines);
	// Use total line count as approximate message count (faster than parsing all)
	const messageCount = allLines.length;

	if (messageCount === 0) return null;

	const result: ConversationSummary = {
		id: sessionId,
		sessionId,
		summary,
		timestamp: lastTimestamp || new Date(),
		messageCount,
		projectId
	};

	setCachedConversation(filePath, fileStat.size, fileStat.mtimeMs, result);
	return result;
}

export async function getConversations(projectId: string): Promise<ConversationSummary[]> {
	const projectPath = join(CLAUDE_PROJECTS_PATH, projectId);
	const files = await readdir(projectPath);
	const jsonlFiles = files.filter(
		(f) => f.endsWith('.jsonl') && !f.startsWith('agent-')
	);

	const results = await processInBatches(
		jsonlFiles,
		(file) => parseFileSummary(
			join(projectPath, file),
			file.replace('.jsonl', ''),
			projectId
		)
	);

	return results
		.filter((c): c is ConversationSummary => c !== null)
		.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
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

async function rgSearch(query: string): Promise<string[]> {
	try {
		// Try common ripgrep locations
		const rgPaths = [
			'rg', // In PATH
			'/usr/local/bin/rg',
			'/opt/homebrew/bin/rg',
			'/usr/bin/rg'
		];

		let rgPath = 'rg';
		for (const path of rgPaths) {
			try {
				await execFileAsync(path, ['--version'], { timeout: 1000 });
				rgPath = path;
				break;
			} catch {
				continue;
			}
		}

		const { stdout } = await execFileAsync(rgPath, [
			'-il', '--glob=*.jsonl', query, CLAUDE_PROJECTS_PATH
		], { maxBuffer: 10 * 1024 * 1024 });
		return stdout.trim().split('\n').filter(Boolean);
	} catch {
		// rg not found or no matches (exit code 1)
		return [];
	}
}

function parseMatchFile(
	filePath: string,
	query: string
): { projectId: string; sessionId: string; file: string } | null {
	const rel = filePath.replace(CLAUDE_PROJECTS_PATH + '/', '');
	const parts = rel.split('/');
	if (parts.length !== 2 || !parts[1].endsWith('.jsonl') || parts[1].startsWith('agent-')) {
		return null;
	}
	return {
		projectId: parts[0],
		sessionId: parts[1].replace('.jsonl', ''),
		file: parts[1]
	};
}

export async function searchConversations(
	query: string,
	limit = 50
): Promise<Array<ConversationSummary & { matchContext: string }>> {
	const matchingFiles = await rgSearch(query);
	if (matchingFiles.length === 0) return [];

	const results: Array<ConversationSummary & { matchContext: string }> = [];
	const lowerQuery = query.toLowerCase();

	const filesToProcess = matchingFiles
		.map((f) => ({ ...parseMatchFile(f, query), fullPath: f }))
		.filter((f): f is { projectId: string; sessionId: string; file: string; fullPath: string } => f.projectId !== undefined);

	const processFile = async (
		item: { projectId: string; sessionId: string; fullPath: string }
	): Promise<(ConversationSummary & { matchContext: string }) | null> => {
		const content = await readFile(item.fullPath, 'utf-8');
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

					if (!matchContext) {
						const msgContent = extractTextContent(entry.message);
						if (msgContent.toLowerCase().includes(lowerQuery)) {
							const idx = msgContent.toLowerCase().indexOf(lowerQuery);
							const start = Math.max(0, idx - 50);
							const end = Math.min(msgContent.length, idx + query.length + 50);
							matchContext = '...' + msgContent.slice(start, end) + '...';
						}
					}
				}
			} catch {
				// Skip
			}
		}

		if (!matchContext || messageCount === 0) return null;

		return {
			id: item.sessionId,
			sessionId: item.sessionId,
			summary: summaries[0] || 'Untitled',
			timestamp: lastTimestamp || new Date(),
			messageCount,
			projectId: item.projectId,
			matchContext
		};
	};

	// Process in batches, stop early when we hit limit
	for (let i = 0; i < filesToProcess.length && results.length < limit; i += BATCH_SIZE) {
		const batch = filesToProcess.slice(i, i + BATCH_SIZE);
		const batchResults = await Promise.all(batch.map(processFile));
		for (const r of batchResults) {
			if (r && results.length < limit) results.push(r);
		}
	}

	return results;
}

async function getSessionTokenStats(filePath: string, sessionId: string): Promise<SessionTokenStats | null> {
	try {
		const content = await readFile(filePath, 'utf-8');
		const lines = content.trim().split('\n').filter(Boolean);

		let totalInputTokens = 0;
		let totalOutputTokens = 0;
		let totalCacheCreationTokens = 0;
		let totalCacheReadTokens = 0;
		let messageCount = 0;
		let summary = '';
		let lastTimestamp: Date | null = null;

		for (const line of lines) {
			try {
				const entry: RawEntry = JSON.parse(line);

				if (entry.type === 'summary' && entry.summary && !summary) {
					summary = entry.summary;
				}

				if (entry.type === 'user' || entry.type === 'assistant') {
					messageCount++;
					const usage = entry.message?.usage;
					if (usage) {
						totalInputTokens += usage.input_tokens || 0;
						totalOutputTokens += usage.output_tokens || 0;
						totalCacheCreationTokens += usage.cache_creation_input_tokens || 0;
						totalCacheReadTokens += usage.cache_read_input_tokens || 0;
					}

					if (entry.timestamp) {
						const ts = new Date(entry.timestamp);
						if (!lastTimestamp || ts > lastTimestamp) lastTimestamp = ts;
					}
				}
			} catch {
				// Skip malformed lines
			}
		}

		if (messageCount === 0) return null;

		const totalTokens = totalInputTokens + totalOutputTokens;

		return {
			session_id: sessionId,
			summary,
			timestamp: lastTimestamp || new Date(),
			total_input_tokens: totalInputTokens,
			total_output_tokens: totalOutputTokens,
			total_cache_creation_tokens: totalCacheCreationTokens,
			total_cache_read_tokens: totalCacheReadTokens,
			total_tokens: totalTokens,
			message_count: messageCount
		};
	} catch {
		return null;
	}
}

export async function getProjectTokenStats(projectId: string): Promise<ProjectTokenStats | null> {
	const cached = getCachedProjectStats(projectId);
	if (cached) return cached;

	const projectPath = join(CLAUDE_PROJECTS_PATH, projectId);
	const files = await readdir(projectPath);
	const jsonlFiles = files.filter((f) => f.endsWith('.jsonl') && !f.startsWith('agent-'));

	const sessionPromises = jsonlFiles.map(async (file) => {
		const sessionId = file.replace('.jsonl', '');
		return getSessionTokenStats(join(projectPath, file), sessionId);
	});

	const sessionsResults = await Promise.all(sessionPromises);
	const sessions = sessionsResults.filter((s): s is SessionTokenStats => s !== null);

	if (sessions.length === 0) return null;

	const totalInputTokens = sessions.reduce((sum, s) => sum + s.total_input_tokens, 0);
	const totalOutputTokens = sessions.reduce((sum, s) => sum + s.total_output_tokens, 0);
	const totalCacheCreationTokens = sessions.reduce((sum, s) => sum + s.total_cache_creation_tokens, 0);
	const totalCacheReadTokens = sessions.reduce((sum, s) => sum + s.total_cache_read_tokens, 0);
	const totalMessages = sessions.reduce((sum, s) => sum + s.message_count, 0);

	sessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

	const result: ProjectTokenStats = {
		project_id: projectId,
		project_name: getProjectDisplayName(decodeProjectName(projectId)),
		project_path: decodeProjectName(projectId),
		total_input_tokens: totalInputTokens,
		total_output_tokens: totalOutputTokens,
		total_cache_creation_tokens: totalCacheCreationTokens,
		total_cache_read_tokens: totalCacheReadTokens,
		total_tokens: totalInputTokens + totalOutputTokens,
		message_count: totalMessages,
		session_count: sessions.length,
		sessions
	};

	setCachedProjectStats(projectId, result);
	return result;
}

export async function getGlobalStats(): Promise<GlobalStatsSummary | null> {
	const cached = getCachedGlobalStats();
	if (cached) return cached;

	try {
		const entries = await readdir(CLAUDE_PROJECTS_PATH);

		const processEntry = async (entry: string): Promise<ProjectTokenStats | null> => {
			try {
				const entryPath = join(CLAUDE_PROJECTS_PATH, entry);
				const stats = await stat(entryPath);
				if (!stats.isDirectory()) return null;
				return await getProjectTokenStats(entry);
			} catch {
				return null;
			}
		};

		const projectStatsResults = await Promise.all(entries.map(processEntry));
		const projectStats = projectStatsResults.filter((p): p is ProjectTokenStats => p !== null);

		let totalProjects = 0;
		let totalSessions = 0;
		let totalMessages = 0;
		let totalInputTokens = 0;
		let totalOutputTokens = 0;
		let totalCacheCreationTokens = 0;
		let totalCacheReadTokens = 0;

		for (const ps of projectStats) {
			totalProjects++;
			totalSessions += ps.session_count;
			totalMessages += ps.message_count;
			totalInputTokens += ps.total_input_tokens;
			totalOutputTokens += ps.total_output_tokens;
			totalCacheCreationTokens += ps.total_cache_creation_tokens;
			totalCacheReadTokens += ps.total_cache_read_tokens;
		}

		projectStats.sort((a, b) => b.total_tokens - a.total_tokens);

		const result: GlobalStatsSummary = {
			total_projects: totalProjects,
			total_sessions: totalSessions,
			total_messages: totalMessages,
			total_input_tokens: totalInputTokens,
			total_output_tokens: totalOutputTokens,
			total_cache_creation_tokens: totalCacheCreationTokens,
			total_cache_read_tokens: totalCacheReadTokens,
			total_tokens: totalInputTokens + totalOutputTokens,
			top_projects: projectStats.slice(0, 10)
		};

		setCachedGlobalStats(result);
		return result;
	} catch {
		return null;
	}
}

export function getMonthlyPeriods(cycleDay: number, count: number = 12): Array<{ period: string; label: string; start: Date; end: Date }> {
	const periods: Array<{ period: string; label: string; start: Date; end: Date }> = [];
	const now = new Date();
	const currentYear = now.getFullYear();
	const currentMonth = now.getMonth();

	for (let i = count - 1; i >= 0; i--) {
		let year = currentYear;
		let month = currentMonth - i;

		while (month < 0) {
			month += 12;
			year -= 1;
		}

		const startDay = Math.min(cycleDay, 28);
		const start = new Date(year, month, startDay, 0, 0, 0, 0);
		const end = new Date(year, month + 1, startDay, 0, 0, 0, 0);

		if (end > now) {
			end.setTime(now.getTime() + 86400000);
		}

		const monthName = start.toLocaleString('default', { month: 'short' });
		periods.push({
			period: `${year}-${String(month + 1).padStart(2, '0')}`,
			label: `${monthName} ${year}`,
			start,
			end
		});
	}

	return periods;
}

export async function getMonthlyStats(
	projectId?: string,
	period?: string,
	cycleDay: number = 1
): Promise<MonthlyStats | null> {
	try {
		const periods = getMonthlyPeriods(cycleDay, 24);
		const selectedPeriod = periods.find(p => p.period === period) || periods[0];

		if (projectId) {
			const projectStats = await getProjectTokenStats(projectId);
			if (!projectStats) return null;

			let inputTokens = 0;
			let outputTokens = 0;
			let cacheCreationTokens = 0;
			let cacheReadTokens = 0;
			let sessions = 0;
			let messages = 0;

			for (const session of projectStats.sessions) {
				const sessionTime = new Date(session.timestamp);
				if (sessionTime >= selectedPeriod.start && sessionTime < selectedPeriod.end) {
					inputTokens += session.total_input_tokens;
					outputTokens += session.total_output_tokens;
					cacheCreationTokens += session.total_cache_creation_tokens;
					cacheReadTokens += session.total_cache_read_tokens;
					sessions++;
					messages += session.message_count;
				}
			}

			return {
				period: selectedPeriod.period,
				period_label: selectedPeriod.label,
				start_date: selectedPeriod.start.toISOString(),
				end_date: selectedPeriod.end.toISOString(),
				total_tokens: inputTokens + outputTokens,
				input_tokens: inputTokens,
				output_tokens: outputTokens,
				cache_creation_tokens: cacheCreationTokens,
				cache_read_tokens: cacheReadTokens,
				sessions,
				messages
			};
		} else {
			const globalStats = await getGlobalStats();
			if (!globalStats) return null;

			let inputTokens = 0;
			let outputTokens = 0;
			let cacheCreationTokens = 0;
			let cacheReadTokens = 0;
			let sessions = 0;
			let messages = 0;

			for (const project of globalStats.top_projects) {
				for (const session of project.sessions) {
					const sessionTime = new Date(session.timestamp);
					if (sessionTime >= selectedPeriod.start && sessionTime < selectedPeriod.end) {
						inputTokens += session.total_input_tokens;
						outputTokens += session.total_output_tokens;
						cacheCreationTokens += session.total_cache_creation_tokens;
						cacheReadTokens += session.total_cache_read_tokens;
						sessions++;
						messages += session.message_count;
					}
				}
			}

			return {
				period: selectedPeriod.period,
				period_label: selectedPeriod.label,
				start_date: selectedPeriod.start.toISOString(),
				end_date: selectedPeriod.end.toISOString(),
				total_tokens: inputTokens + outputTokens,
				input_tokens: inputTokens,
				output_tokens: outputTokens,
				cache_creation_tokens: cacheCreationTokens,
				cache_read_tokens: cacheReadTokens,
				sessions,
				messages
			};
		}
	} catch {
		return null;
	}
}

export function getWeeklyPeriods(
	cycleDay: number,
	count: number = 16,
	cycleTime: string = '00:00',
	cycleTimezone: string = 'UTC'
): Array<{ period: string; label: string; start: Date; end: Date }> {
	const periods: Array<{ period: string; label: string; start: Date; end: Date }> = [];

	const now = new Date();
	const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	const [hours, minutes] = cycleTime.split(':').map(Number);

	for (let i = count - 1; i >= 0; i--) {
		const tempDate = new Date(now);

		const currentDayOfWeek = tempDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: cycleTimezone });
		const currentDayIndex = dayNames.findIndex(d => currentDayOfWeek.toLowerCase().startsWith(d.toLowerCase()));

		const daysSinceCycleStart = (currentDayIndex - cycleDay + 7) % 7;
		const daysToAdd = 7 * i + daysSinceCycleStart;

		const weekEndStr = new Date(tempDate.getTime() - daysToAdd * 24 * 60 * 60 * 1000).toLocaleString('en-US', {
			timeZone: cycleTimezone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false
		});

		const weekEnd = new Date(weekEndStr);
		weekEnd.setHours(hours, minutes, 0, 0);

		const weekStart = new Date(weekEnd);
		weekStart.setDate(weekEnd.getDate() - 6);

		const startMonth = weekStart.toLocaleString('default', { month: 'short' });
		const endMonth = weekEnd.toLocaleString('default', { month: 'short' });
		const startDate = weekStart.getDate();
		const endDate = weekEnd.getDate();

		if (startMonth === endMonth) {
			periods.push({
				period: `W${Math.ceil((weekEnd.getTime() - new Date(weekEnd.getFullYear(), 0, 0).getTime()) / (7 * 24 * 60 * 60 * 1000)).toString().padStart(2, '0')}`,
				label: `${startMonth} ${startDate}-${endDate}`,
				start: weekStart,
				end: new Date(weekEnd.getTime() + 7 * 24 * 60 * 60 * 1000)
			});
		} else {
			periods.push({
				period: `W${Math.ceil((weekEnd.getTime() - new Date(weekEnd.getFullYear(), 0, 0).getTime()) / (7 * 24 * 60 * 60 * 1000)).toString().padStart(2, '0')}`,
				label: `${startMonth} ${startDate} - ${endMonth} ${endDate}`,
				start: weekStart,
				end: new Date(weekEnd.getTime() + 7 * 24 * 60 * 60 * 1000)
			});
		}
	}

	return periods;
}

export async function getWeeklyStats(
	projectId?: string,
	period?: string,
	cycleDay: number = 0,
	cycleTime: string = '00:00',
	cycleTimezone: string = 'UTC'
): Promise<import('$lib/types').WeeklyStats | null> {
	try {
		const periods = getWeeklyPeriods(cycleDay, 16, cycleTime, cycleTimezone);
		const selectedPeriod = periods.find(p => p.period === period) || periods[0];

		const computeStats = async () => {
			let inputTokens = 0;
			let outputTokens = 0;
			let cacheCreationTokens = 0;
			let cacheReadTokens = 0;
			let sessions = 0;
			let messages = 0;

			const processSessions = (sessionsToProcess: Array<{ timestamp: Date; total_input_tokens: number; total_output_tokens: number; total_cache_creation_tokens: number; total_cache_read_tokens: number; message_count: number }>) => {
				for (const session of sessionsToProcess) {
					const sessionTime = new Date(session.timestamp);
					if (sessionTime >= selectedPeriod.start && sessionTime < selectedPeriod.end) {
						inputTokens += session.total_input_tokens;
						outputTokens += session.total_output_tokens;
						cacheCreationTokens += session.total_cache_creation_tokens;
						cacheReadTokens += session.total_cache_read_tokens;
						sessions++;
						messages += session.message_count;
					}
				}
			};

			if (projectId) {
				const projectStats = await getProjectTokenStats(projectId);
				if (projectStats) {
					processSessions(projectStats.sessions);
				}
			} else {
				const globalStats = await getGlobalStats();
				if (globalStats) {
					for (const project of globalStats.top_projects) {
						processSessions(project.sessions);
					}
				}
			}

			return {
				period: selectedPeriod.period,
				period_label: selectedPeriod.label,
				start_date: selectedPeriod.start.toISOString(),
				end_date: selectedPeriod.end.toISOString(),
				total_tokens: inputTokens + outputTokens,
				input_tokens: inputTokens,
				output_tokens: outputTokens,
				cache_creation_tokens: cacheCreationTokens,
				cache_read_tokens: cacheReadTokens,
				sessions,
				messages
			};
		};

		return await computeStats();
	} catch {
		return null;
	}
}

export async function getWeeklyStatsHistory(
	projectId?: string,
	count: number = 12,
	cycleDay: number = 0,
	cycleTime: string = '00:00',
	cycleTimezone: string = 'UTC'
): Promise<(import('$lib/types').WeeklyStats & { available_periods?: Array<{ value: string; label: string }> })[]> {
	try {
		const periods = getWeeklyPeriods(cycleDay, count, cycleTime, cycleTimezone);
		const results: (import('$lib/types').WeeklyStats & { available_periods?: Array<{ value: string; label: string }> })[] = [];

		for (const p of periods) {
			let inputTokens = 0;
			let outputTokens = 0;
			let cacheCreationTokens = 0;
			let cacheReadTokens = 0;
			let sessions = 0;
			let messages = 0;

			const processSessions = (sessionsToProcess: Array<{ timestamp: Date; total_input_tokens: number; total_output_tokens: number; total_cache_creation_tokens: number; total_cache_read_tokens: number; message_count: number }>) => {
				for (const session of sessionsToProcess) {
					const sessionTime = new Date(session.timestamp);
					if (sessionTime >= p.start && sessionTime < p.end) {
						inputTokens += session.total_input_tokens;
						outputTokens += session.total_output_tokens;
						cacheCreationTokens += session.total_cache_creation_tokens;
						cacheReadTokens += session.total_cache_read_tokens;
						sessions++;
						messages += session.message_count;
					}
				}
			};

			if (projectId) {
				const projectStats = await getProjectTokenStats(projectId);
				if (projectStats) {
					processSessions(projectStats.sessions);
				}
			} else {
				const globalStats = await getGlobalStats();
				if (globalStats) {
					for (const project of globalStats.top_projects) {
						processSessions(project.sessions);
					}
				}
			}

			results.push({
				period: p.period,
				period_label: p.label,
				start_date: p.start.toISOString(),
				end_date: p.end.toISOString(),
				total_tokens: inputTokens + outputTokens,
				input_tokens: inputTokens,
				output_tokens: outputTokens,
				cache_creation_tokens: cacheCreationTokens,
				cache_read_tokens: cacheReadTokens,
				sessions,
				messages,
				available_periods: periods.map(per => ({ value: per.period, label: per.label }))
			});
		}

		return results;
	} catch {
		return [];
	}
}

export async function getHourlyUsage(
	cycleDay: number = 0,
	cycleTime: string = '00:00',
	cycleTimezone: string = 'UTC'
): Promise<HourlyUsageSummary | null> {
	try {
		const periods = getWeeklyPeriods(cycleDay, 2, cycleTime, cycleTimezone);
		if (periods.length === 0) return null;

		const currentPeriod = periods[periods.length - 1];
		const previousPeriod = periods.length > 1 ? periods[periods.length - 2] : null;
		const hourCount = Math.ceil((currentPeriod.end.getTime() - currentPeriod.start.getTime()) / 3600000);

		const hours = Array.from({ length: hourCount }, (_, index) => {
			const hourStart = new Date(currentPeriod.start.getTime() + index * 3600000);
			return {
				hour_start: hourStart.toISOString(),
				label: formatHourLabel(hourStart, cycleTimezone),
				all_tokens: 0,
				non_sonnet_tokens: 0,
				sonnet_tokens: 0
			};
		});

		let totalAllTokens = 0;
		let totalNonSonnetTokens = 0;
		let totalSonnetTokens = 0;
		let previousWeekNonSonnetTokens = 0;

		const entries = await readdir(CLAUDE_PROJECTS_PATH);

		for (const entry of entries) {
			try {
				const entryPath = join(CLAUDE_PROJECTS_PATH, entry);
				const stats = await stat(entryPath);
				if (!stats.isDirectory()) continue;

				const files = await readdir(entryPath);
				const jsonlFiles = files.filter((f) => f.endsWith('.jsonl') && !f.startsWith('agent-'));

				for (const file of jsonlFiles) {
					const filePath = join(entryPath, file);
					let content = '';
					try {
						content = await readFile(filePath, 'utf-8');
					} catch {
						continue;
					}
					const lines = content.trim().split('\n').filter(Boolean);

					for (const line of lines) {
						try {
							const entryData: RawEntry = JSON.parse(line);
							if (entryData.type !== 'user' && entryData.type !== 'assistant') continue;

							const usage = entryData.message?.usage;
							const ts = entryData.timestamp;
							if (!usage || !ts) continue;

							const timestamp = new Date(ts);
							const totalTokens = (usage.input_tokens || 0) + (usage.output_tokens || 0);
							const model = entryData.message?.model || '';
							const isSonnet = model.toLowerCase().includes('sonnet');

							if (timestamp >= currentPeriod.start && timestamp < currentPeriod.end) {
								const index = Math.floor((timestamp.getTime() - currentPeriod.start.getTime()) / 3600000);
								if (index >= 0 && index < hours.length) {
									hours[index].all_tokens += totalTokens;
									totalAllTokens += totalTokens;
									if (isSonnet) {
										hours[index].sonnet_tokens += totalTokens;
										totalSonnetTokens += totalTokens;
									} else {
										hours[index].non_sonnet_tokens += totalTokens;
										totalNonSonnetTokens += totalTokens;
									}
								}
							} else if (previousPeriod && timestamp >= previousPeriod.start && timestamp < previousPeriod.end) {
								if (!isSonnet) {
									previousWeekNonSonnetTokens += totalTokens;
								}
							}
						} catch {
							// Skip malformed lines
						}
					}
				}
			} catch {
				continue;
			}
		}

		return {
			start_date: currentPeriod.start.toISOString(),
			end_date: currentPeriod.end.toISOString(),
			timezone: cycleTimezone,
			hours,
			totals: {
				all_tokens: totalAllTokens,
				non_sonnet_tokens: totalNonSonnetTokens,
				sonnet_tokens: totalSonnetTokens
			},
			inferred_limit_non_sonnet: previousWeekNonSonnetTokens || undefined,
			last_completed_week_start: previousPeriod?.start.toISOString(),
			last_completed_week_end: previousPeriod?.end.toISOString()
		};
	} catch {
		return null;
	}
}

export async function getTokenAttribution(options: {
	projectId?: string;
	range?: 'current_week' | 'last_week' | 'all_time' | 'custom';
	start?: string;
	end?: string;
	cycleDay?: number;
	cycleTime?: string;
	cycleTimezone?: string;
}): Promise<TokenAttributionSummary | null> {
	try {
		const {
			projectId,
			range = 'current_week',
			start,
			end,
			cycleDay = 0,
			cycleTime = '00:00',
			cycleTimezone = 'UTC'
		} = options;

		const now = new Date();
		let startDate = new Date(0);
		let endDate = now;
		let resolvedRange: TokenAttributionSummary['range'] = range;

		if (start && end) {
			startDate = new Date(start);
			endDate = new Date(end);
			resolvedRange = 'custom';
		} else if (range === 'current_week' || range === 'last_week') {
			const periods = getWeeklyPeriods(cycleDay, 2, cycleTime, cycleTimezone);
			const currentPeriod = periods[periods.length - 1];
			const previousPeriod = periods.length > 1 ? periods[periods.length - 2] : currentPeriod;
			if (range === 'current_week') {
				startDate = currentPeriod.start;
				endDate = currentPeriod.end;
			} else {
				startDate = previousPeriod.start;
				endDate = previousPeriod.end;
			}
		} else if (range === 'all_time') {
			startDate = new Date(0);
			endDate = now;
		}

		const categories: Record<TokenAttributionCategory, TokenAttributionTotals> = {
			skills: emptyAttributionTotals(),
			agents: emptyAttributionTotals(),
			commands: emptyAttributionTotals(),
			mcps: emptyAttributionTotals(),
			other: emptyAttributionTotals()
		};

		const skillBreakdown = new Map<string, TokenAttributionTotals>();
		const agentBreakdown = new Map<string, TokenAttributionTotals>();
		const commandBreakdown = new Map<string, TokenAttributionTotals>();
		const mcpBreakdown = new Map<string, TokenAttributionTotals>();

		const COMMAND_TOOL_NAMES = new Set(['Bash', 'Shell']);

		const projectPaths: string[] = [];
		if (projectId) {
			projectPaths.push(join(CLAUDE_PROJECTS_PATH, projectId));
		} else {
			const entries = await readdir(CLAUDE_PROJECTS_PATH);
			for (const entry of entries) {
				projectPaths.push(join(CLAUDE_PROJECTS_PATH, entry));
			}
		}

		for (const projectPath of projectPaths) {
			let stats;
			try {
				stats = await stat(projectPath);
			} catch {
				continue;
			}
			if (!stats.isDirectory()) continue;

			let files: string[];
			try {
				files = await readdir(projectPath);
			} catch {
				continue;
			}

			for (const file of files) {
				if (!file.endsWith('.jsonl')) continue;
				const isAgentFile = file.startsWith('agent-');

				const filePath = join(projectPath, file);
				let content = '';
				try {
					content = await readFile(filePath, 'utf-8');
				} catch {
					continue;
				}

				const lines = content.trim().split('\n').filter(Boolean);
				for (const line of lines) {
					try {
						const entry: RawEntry = JSON.parse(line);
						if (entry.type !== 'user' && entry.type !== 'assistant') continue;
						const usage = entry.message?.usage;
						const timestamp = entry.timestamp ? new Date(entry.timestamp) : null;
						if (!usage || !timestamp) continue;
						if (timestamp < startDate || timestamp >= endDate) continue;

						const toolCalls = extractToolCalls(entry.message);
						const skillNames = toolCalls
							.filter((tool) => tool.name === 'Skill')
							.map((tool) => String(tool.input?.skill || 'unknown'));
						const mcpNames = toolCalls
							.filter((tool) => tool.name.startsWith('mcp__'))
							.map((tool) => tool.name);
						const commandNames = toolCalls
							.filter((tool) => COMMAND_TOOL_NAMES.has(tool.name))
							.map((tool) => {
								const command = typeof tool.input?.command === 'string' ? tool.input.command : tool.name;
								return truncateLabel(command, 140);
							});

						let category: TokenAttributionCategory = 'other';
						let breakdownKey = 'other';

						if (isAgentFile || entry.agentId) {
							category = 'agents';
							breakdownKey = entry.agentId || file.replace('.jsonl', '');
						} else if (skillNames.length > 0) {
							category = 'skills';
							breakdownKey = skillNames.length === 1 ? skillNames[0] : 'multiple skills';
						} else if (mcpNames.length > 0) {
							category = 'mcps';
							breakdownKey = mcpNames.length === 1 ? mcpNames[0] : 'multiple mcps';
						} else if (commandNames.length > 0) {
							category = 'commands';
							breakdownKey = commandNames.length === 1 ? commandNames[0] : 'multiple commands';
						}

						addAttributionTotals(categories[category], usage);

						const addBreakdown = (map: Map<string, TokenAttributionTotals>, key: string) => {
							if (!map.has(key)) {
								map.set(key, emptyAttributionTotals());
							}
							addAttributionTotals(map.get(key)!, usage);
						};

						if (category === 'skills') addBreakdown(skillBreakdown, breakdownKey);
						if (category === 'agents') addBreakdown(agentBreakdown, breakdownKey);
						if (category === 'commands') addBreakdown(commandBreakdown, breakdownKey);
						if (category === 'mcps') addBreakdown(mcpBreakdown, breakdownKey);
					} catch {
						continue;
					}
				}
			}
		}

		const toTopList = (map: Map<string, TokenAttributionTotals>, limit = 10): TokenAttributionItem[] => {
			return Array.from(map.entries())
				.map(([name, totals]) => ({
					name,
					...totals
				}))
				.sort((a, b) => b.total_tokens - a.total_tokens)
				.slice(0, limit);
		};

		return {
			start_date: startDate.toISOString(),
			end_date: endDate.toISOString(),
			range: resolvedRange,
			timezone: cycleTimezone,
			project_id: projectId,
			categories,
			top_skills: toTopList(skillBreakdown),
			top_agents: toTopList(agentBreakdown),
			top_commands: toTopList(commandBreakdown),
			top_mcps: toTopList(mcpBreakdown)
		};
	} catch {
		return null;
	}
}
