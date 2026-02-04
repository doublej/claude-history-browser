import type { Project, ConversationSummary, Conversation } from './types';

class HistoryStore {
	projects = $state<Project[]>([]);
	selectedProject = $state<Project | null>(null);
	conversations = $state<ConversationSummary[]>([]);
	selectedConversation = $state<Conversation | null>(null);
	searchQuery = $state('');
	searchResults = $state<Array<ConversationSummary & { matchContext: string }>>([]);
	isLoading = $state(false);
	isSearching = $state(false);
	projectsLoading = $state(false);
	conversationsLoading = $state(false);
	conversationLoading = $state(false);

	private updateLoading() {
		this.isLoading = this.projectsLoading || this.conversationsLoading || this.conversationLoading;
	}

	async loadProjects() {
		this.projectsLoading = true;
		this.updateLoading();
		try {
			const res = await fetch('/api/projects');
			this.projects = await res.json();
		} finally {
			this.projectsLoading = false;
			this.updateLoading();
		}
	}

	async selectProject(project: Project) {
		this.selectedProject = project;
		this.selectedConversation = null;
		this.conversationsLoading = true;
		this.updateLoading();
		try {
			const res = await fetch(`/api/projects/${project.id}/conversations`);
			this.conversations = await res.json();
		} finally {
			this.conversationsLoading = false;
			this.updateLoading();
		}
	}

	async selectConversation(conv: ConversationSummary) {
		this.conversationLoading = true;
		this.updateLoading();
		try {
			const res = await fetch(
				`/api/projects/${conv.projectId}/conversations/${conv.id}`
			);
			this.selectedConversation = await res.json();
		} finally {
			this.conversationLoading = false;
			this.updateLoading();
		}
	}

	async search(query: string) {
		this.searchQuery = query;
		if (query.length < 2) {
			this.searchResults = [];
			return;
		}
		this.isSearching = true;
		try {
			const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
			this.searchResults = await res.json();
		} finally {
			this.isSearching = false;
		}
	}

	clearSearch() {
		this.searchQuery = '';
		this.searchResults = [];
	}
}

export const store = new HistoryStore();
