import { json, error } from '@sveltejs/kit';
import { getConversation } from '$lib/server/history-parser';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const conversation = await getConversation(params.projectId, params.conversationId);

	if (!conversation) {
		throw error(404, 'Conversation not found');
	}

	return json(conversation);
};
