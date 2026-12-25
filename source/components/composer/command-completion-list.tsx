import {Box, Text} from 'ink';
import {useMemo} from 'react';
import {completionWindow} from '@/components/composer/completion-window';
import {useTheme} from '@/hooks/useTheme';
import type {Completion} from '@/types/index';

const MAX_COMMAND_COMPLETION_ROWS = 10;

/** The slash-command menu, windowed around the highlighted entry. */
export function CommandCompletionList({
	completions,
	selectedIndex,
	isVisited = false,
	onSelect,
}: {
	completions: Completion[];
	selectedIndex: number;
	/** The user went to the highlighted entry, so it has the semantic focus. */
	isVisited?: boolean;
	/** Complete to this entry, as Enter does for the highlighted one. */
	onSelect?: (completion: Completion) => void;
}) {
	const {colors} = useTheme();
	const visible = useMemo(
		() =>
			completionWindow(completions, selectedIndex, MAX_COMMAND_COMPLETION_ROWS),
		[completions, selectedIndex],
	);
	return (
		<Box
			flexDirection="column"
			marginTop={1}
			aria-role="listbox"
			aria-label="Available commands"
		>
			<Text color={colors.secondary} aria-hidden>
				Available commands:
			</Text>
			{visible.items.map((completion, index) => {
				const isSelected = visible.start + index === selectedIndex;
				return (
					<Box
						key={`${completion.isCustom ? 'custom' : 'built-in'}-${completion.name}`}
						aria-role="option"
						aria-state={{selected: isSelected}}
						accessibilityActive={isSelected}
						accessibilityFocused={isSelected && isVisited}
						aria-posinset={visible.start + index + 1}
						aria-setsize={completions.length}
						accessibilityActions={
							onSelect && {click: () => onSelect(completion)}
						}
					>
						<Text
							color={
								isSelected
									? colors.info
									: completion.isCustom
										? colors.info
										: colors.primary
							}
							bold={isSelected}
						>
							{isSelected ? '▸ ' : '  '}/{completion.name}
						</Text>
					</Box>
				);
			})}
			{completions.length > MAX_COMMAND_COMPLETION_ROWS && (
				<Text color={colors.secondary}>
					Showing {visible.start + 1}-{visible.end} of {completions.length}
				</Text>
			)}
		</Box>
	);
}
