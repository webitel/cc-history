import { getMediaUrl } from '@webitel/api-services/api';
import type {
	WebitelChatMessage,
	WebitelChatPeer,
} from '@webitel/api-services/gen';
import { getMediaUrlAuth } from '../../../../../../../../../../../app/scripts/getMediaUrlAuth';

// Normalize function to transform API messages to ChatMessageType format
export const normalizeMessages = (
	messages: WebitelChatMessage[],
	peers: WebitelChatPeer[],
) => {
	if (!messages?.length) return [];

	return messages
		.map((message) => {
			const peer = peers?.[+message.from?.id - 1];

			return {
				id: parseInt(message.id, 10),
				file: message.file && {
					...message.file,
					mime: message.file.type,
					url: getMediaUrl(message.file.id, {
						auth: getMediaUrlAuth(),
					}),
				},
				member: {
					id: message.from?.id ?? '',
					name: message.from?.name ?? '',
					self: peer?.type === 'user' || peer?.type === 'bot',
					type: peer?.type,
				},
				chat: message.chat,
				createdAt: new Date(parseInt(message.date, 10)).getTime(),
				channelId: message.chat?.id,
				text: message.text,
			};
		})
		.reverse();
};
