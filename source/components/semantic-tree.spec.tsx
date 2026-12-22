import test from 'ava';
import React, {useState} from 'react';
import {ItemSelector} from '@/components/item-selector';
import QuestionPrompt from '@/components/question-prompt';
import TextInput from '@/components/text-input';
import {CommandCompletionList} from '@/components/composer/command-completion-list';
import {FileMentionList} from '@/components/composer/file-mention-list';
import type {MentionCompletion} from '@/components/composer/useFileMentions';
import UserMessage from '@/components/user-message';
import {renderSemanticTree} from '@/test-utils/render-semantic-tree';
import {ModelSelectionList} from '@/wizards/steps/model-selection-list';

console.log('\nsemantic-tree.spec.tsx');

const items = [
	{label: 'alpha', value: 'a'},
	{label: 'beta', value: 'b'},
	{label: 'gamma', value: 'c'},
];

// Input keeps Ink listening to the terminal, as the composer does in the app.
function KeepListening() {
	return <TextInput value="" onChange={() => {}} />;
}

test('a selector is a dialog with a list to choose from', async t => {
	const chosen: string[] = [];
	let cancelled = 0;
	const tree = await renderSemanticTree(
		<ItemSelector
			title="Pick a model"
			items={items}
			onSelect={value => chosen.push(value)}
			onCancel={() => cancelled++}
		/>,
	);
	t.teardown(tree.unmount);

	const options = tree.findAll('option');
	t.deepEqual(
		options.map(({label, selected, pos, size}) => [label, selected, pos, size]),
		[
			['alpha', true, 1, 3],
			['beta', false, 2, 3],
			['gamma', false, 3, 3],
		],
	);
	t.is(tree.focused()?.label, 'alpha');

	await tree.act(tree.find('option', 'gamma'), 'focus');
	t.is(tree.focused()?.label, 'gamma');
	await tree.act(tree.find('option', 'beta'), 'click');
	t.deepEqual(chosen, ['b']);
	await tree.act(tree.find('dialog', 'Pick a model'), 'dismiss');
	t.is(cancelled, 1);
});

test('a searchable selector has a field that filters the list', async t => {
	const tree = await renderSemanticTree(
		<ItemSelector
			title="Pick a model"
			items={items}
			searchable
			onSelect={() => {}}
			onCancel={() => {}}
		/>,
	);
	t.teardown(tree.unmount);

	t.is(tree.focused()?.label, 'Filter');
	t.is(tree.focused()?.active, tree.find('option', 'alpha').id);

	await tree.setValue(tree.find('combobox', 'Filter'), 'bet');
	t.is(tree.find('combobox').value, 'bet');
	t.is(tree.focused()?.active, tree.find('option', 'beta').id);
	t.deepEqual(
		tree.findAll('option').map(option => option.label),
		['beta'],
	);
});

test('a text field has its text, and takes new text', async t => {
	function Field() {
		const [value, setValue] = useState('one');
		return <TextInput label="Name" value={value} onChange={setValue} />;
	}
	const tree = await renderSemanticTree(<Field />);
	t.teardown(tree.unmount);

	t.is(tree.focused()?.label, 'Name');
	t.is(tree.find('textbox', 'Name').value, 'one');
	await tree.setValue(tree.find('textbox', 'Name'), 'two');
	t.is(tree.find('textbox', 'Name').value, 'two');
});

test('the text of a masked field is left out', async t => {
	const tree = await renderSemanticTree(
		<TextInput label="API key" mask="*" value="hunter2" onChange={() => {}} />,
	);
	t.teardown(tree.unmount);

	const field = tree.find('textbox', 'API key');
	t.true(field.protected);
	t.is(field.value, undefined);
});

test('completions can be clicked', async t => {
	const commands: string[] = [];
	const files: string[] = [];
	const completions: MentionCompletion[] = ['a.ts', 'b.ts'].map(path => ({
		path,
		displayPath: path,
		score: 1,
	}));
	const tree = await renderSemanticTree(
		<>
			<KeepListening />
			<CommandCompletionList
				completions={[
					{name: 'help', isCustom: false},
					{name: 'clear', isCustom: false},
				]}
				selectedIndex={0}
				onSelect={({name}) => commands.push(name)}
			/>
			<FileMentionList
				completions={completions}
				selectedIndex={1}
				onSelect={({path}) => files.push(path)}
			/>
		</>,
	);
	t.teardown(tree.unmount);

	await tree.act(tree.find('option', '/clear'), 'click');
	await tree.act(tree.find('option', 'a.ts'), 'click');
	t.deepEqual(commands, ['clear']);
	t.deepEqual(files, ['a.ts']);
	t.true(tree.find('option', 'b.ts').selected);
});

test('a question can be answered and declined', async t => {
	const answers: string[] = [];
	const ask = () => (
		<QuestionPrompt
			question={{
				question: 'Which one?',
				options: ['Left', 'Right'],
				allowFreeform: false,
			}}
			onAnswer={answer => answers.push(answer)}
		/>
	);
	const first = await renderSemanticTree(ask());
	t.teardown(first.unmount);
	await first.act(first.find('option', 'Right'), 'click');

	const second = await renderSemanticTree(ask());
	t.teardown(second.unmount);
	await second.act(second.find('dialog', 'Question'), 'dismiss');
	t.deepEqual(answers, ['Right', 'User declined to answer']);
});

test('models to configure are checkboxes', async t => {
	const toggled: string[] = [];
	const tree = await renderSemanticTree(
		<ModelSelectionList
			title="Models"
			models={[
				{id: 'one', name: 'one'},
				{id: 'two', name: 'Two'},
			]}
			selectedIds={new Set(['two'])}
			error={null}
			isNarrow={false}
			onToggle={id => toggled.push(id)}
			onSelectAll={() => {}}
			onDone={() => {}}
			onManualEntry={() => {}}
			onBack={() => {}}
		/>,
	);
	t.teardown(tree.unmount);

	t.is(tree.focused()?.label, 'one');
	t.true(tree.find('checkbox', 'Two — two').checked);
	await tree.act(tree.find('checkbox', 'one'), 'click');
	t.deepEqual(toggled, ['one']);
});

test('a message is a group named after who wrote it', async t => {
	const tree = await renderSemanticTree(
		<>
			<KeepListening />
			<UserMessage message="Hello there" />
		</>,
	);
	t.teardown(tree.unmount);

	t.truthy(tree.find('group', 'You'));
	t.truthy(tree.find('text', 'Hello there'));
	t.false(tree.findAll('text').some(text => text.label === 'You:'));
});
