import type { ConversationSummary, Project, GlobalStatsSummary, ProjectTokenStats } from '$lib/types';

interface CacheEntry<T> {
	data: T;
	key: string; // size:mtimeMs fingerprint
}

interface TtlEntry<T> {
	data: T;
	expires: number;
}

const conversationCache = new Map<string, CacheEntry<ConversationSummary>>();
let projectCache: TtlEntry<Project[]> | null = null;
let globalStatsCache: TtlEntry<GlobalStatsSummary> | null = null;
const projectStatsCache = new Map<string, TtlEntry<ProjectTokenStats>>();

const PROJECT_TTL_MS = 30_000;
const STATS_TTL_MS = 30_000;
const PROJECT_STATS_TTL_MS = 30_000;

function fileKey(size: number, mtimeMs: number): string {
	return `${size}:${mtimeMs}`;
}

export function getCachedConversation(
	filePath: string,
	size: number,
	mtimeMs: number
): ConversationSummary | null {
	const entry = conversationCache.get(filePath);
	if (!entry) return null;
	return entry.key === fileKey(size, mtimeMs) ? entry.data : null;
}

export function setCachedConversation(
	filePath: string,
	size: number,
	mtimeMs: number,
	data: ConversationSummary
): void {
	conversationCache.set(filePath, { data, key: fileKey(size, mtimeMs) });
}

export function getCachedProjects(): Project[] | null {
	if (!projectCache) return null;
	if (Date.now() > projectCache.expires) {
		projectCache = null;
		return null;
	}
	return projectCache.data;
}

export function setCachedProjects(data: Project[]): void {
	projectCache = { data, expires: Date.now() + PROJECT_TTL_MS };
}

export function getCachedGlobalStats(): GlobalStatsSummary | null {
	if (!globalStatsCache) return null;
	if (Date.now() > globalStatsCache.expires) {
		globalStatsCache = null;
		return null;
	}
	return globalStatsCache.data;
}

export function setCachedGlobalStats(data: GlobalStatsSummary): void {
	globalStatsCache = { data, expires: Date.now() + STATS_TTL_MS };
}

export function getCachedProjectStats(projectId: string): ProjectTokenStats | null {
	const entry = projectStatsCache.get(projectId);
	if (!entry) return null;
	if (Date.now() > entry.expires) {
		projectStatsCache.delete(projectId);
		return null;
	}
	return entry.data;
}

export function setCachedProjectStats(projectId: string, data: ProjectTokenStats): void {
	projectStatsCache.set(projectId, { data, expires: Date.now() + PROJECT_STATS_TTL_MS });
}
