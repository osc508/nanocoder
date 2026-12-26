import {Box, Text} from 'ink';
import {useMemo} from 'react';
import {completionWindow} from '@/components/composer/completion-window';
import {
	decodeMCPResourcePath,
	type MentionCompletion,
} from '@/components/composer/useFileMentions';
import {useTheme} from '@/hooks/useTheme';

const MAX_FILE_COMPLETION_ROWS = 5;

/** The `@` mention suggestions, windowed around the highlighted entry. */
export function FileMentionList({
	completions,
	selectedIndex,
	isVisited = false,
	onSelect,
}: {
	completions: MentionCompletion[];
	selectedIndex: number;
	/** The user went to the highlighted entry, so it has the semantic focus. */
	isVisited?: boolean;
	/** Attach this entry, as Tab does for the highlighted one. */
	onSelect?: (completion: MentionCompletion) => void;
}) {
	const {colors} = useTheme();
	const visible = useMemo(
		() =>
			completionWindow(completions, selectedIndex, MAX_FILE_COMPLETION_ROWS),
		[completions, selectedIndex],
	);
	return (
		<Box
			flexDirection="column"
			marginTop={1}
			aria-role="listbox"
			aria-label="File suggestions"
			aria-description="Up and Down to navigate, Tab to select"
		>
			<Text color={colors.secondary} aria-hidden>
				File suggestions (↑/↓ to navigate, Tab to select):
			</Text>
			{visible.items.map((file, index) => {
				const isSelected = visible.start + index === selectedIndex;
				return (
					<Box
						key={file.path}
						aria-role="option"
						aria-state={{selected: isSelected}}
						accessibilityActive={isSelected}
						accessibilityFocused={isSelected && isVisited}
						aria-posinset={visible.start + index + 1}
						aria-setsize={completions.length}
						accessibilityActions={onSelect && {click: () => onSelect(file)}}
					>
						<Text
							color={isSelected ? colors.info : colors.primary}
							bold={isSelected}
						>
							{isSelected ? '▸ ' : '  '}
							{decodeMCPResourcePath(file.path) ? file.displayPath : file.path}
						</Text>
					</Box>
				);
			})}
			{completions.length > MAX_FILE_COMPLETION_ROWS && (
				<Text color={colors.secondary}>
					Showing {visible.start + 1}-{visible.end} of {completions.length}
				</Text>
			)}
		</Box>
	);
}
