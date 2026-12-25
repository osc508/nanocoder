import {stripVTControlCharacters} from 'node:util';
import {Box} from 'ink';
import {memo, useEffect, useState} from 'react';
import {useTheme} from '@/hooks/useTheme';
import {parseMarkdownParts} from '@/markdown-parser/index';

/** Long enough for terminals that limit how often they announce something. */
const ANNOUNCEMENT_MS = 2000;

/** Box drawing, block elements and geometric shapes, as in tables. */
const DRAWING_REGEX = /[\u2500-\u25FF]+/g;

/**
 * Has screen readers say a finished reply, on terminals that support OSC 508.
 * It takes up no space on screen.
 *
 * The message itself can't be the live region. It's news again to the terminal
 * whenever it scrolls back into view, only the part on screen is described, and
 * outside the alternate screen it's printed above the frame, where nothing is.
 * The text goes away again so that it isn't there twice for someone who
 * explores the screen, and so that the same reply can be said another time.
 */
export const ReplyAnnouncement = memo(function ReplyAnnouncement({
	reply,
}: {
	/** A new object for each reply. */
	reply: {text: string} | null;
}) {
	const {colors} = useTheme();
	const [said, setSaid] = useState<typeof reply>(null);

	useEffect(() => {
		if (!reply) return;
		const timer = setTimeout(() => setSaid(reply), ANNOUNCEMENT_MS);
		return () => clearTimeout(timer);
	}, [reply]);

	const text =
		reply && reply !== said
			? stripVTControlCharacters(
					parseMarkdownParts(reply.text, colors)
						.map(part => part.content)
						.join('\n'),
				)
					.replace(DRAWING_REGEX, ' ')
					.trim()
			: '';

	return text ? <Box aria-role="status" aria-valuetext={text} /> : null;
});
