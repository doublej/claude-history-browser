import { json } from '@sveltejs/kit';
import { getConversations } from '$lib/server/history-parser';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const conversations = await getConversations(params.projectId);
	return json(conversations);
};
