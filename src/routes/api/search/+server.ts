import { json } from '@sveltejs/kit';
import { searchConversations } from '$lib/server/history-parser';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const query = url.searchParams.get('q') || '';

	if (query.length < 2) {
		return json([]);
	}

	const results = await searchConversations(query);
	return json(results);
};
