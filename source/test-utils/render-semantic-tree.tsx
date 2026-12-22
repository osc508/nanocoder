import {PassThrough} from 'node:stream';
import {render} from 'ink';
import React from 'react';
import {TestThemeProvider} from './render-with-theme';

interface SemanticNode {
	id: number;
	role: string;
	label?: string;
	value?: string;
	description?: string;
	selected?: boolean;
	checked?: boolean;
	protected?: boolean;
	pos?: number;
	size?: number;
	actions?: string[];
	active?: number;
	children?: number[];
}

interface SemanticUpdate {
	root?: number;
	focus?: number;
	nodes?: SemanticNode[];
	remove?: number[];
}

const ACTION_NUMBERS = {click: 1, focus: 2, dismiss: 11} as const;

// The terminal's side of OSC 508: it supports the protocol and wants trees.
const SUPPORTED_AND_WANTED = '\u001B[?2508;2$y\u001B[?62c\u001B[?508;2y';
const UPDATE_REGEX =
	// eslint-disable-next-line no-control-regex
	/\u001B\]508;t=update[^;]*;([^\u001B]*)\u001B\\/g;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Render a component on a pretend terminal that supports OSC 508, and read back
 * the semantic tree that Ink describes it with.
 */
export async function renderSemanticTree(element: React.ReactElement) {
	let written = '';
	const stdin = Object.assign(new PassThrough(), {
		isTTY: true,
		setRawMode: () => stdin,
		ref: () => stdin,
		unref: () => stdin,
	});
	const stdout = Object.assign(new PassThrough(), {
		isTTY: true,
		columns: 100,
		rows: 50,
	});
	stdout.on('data', chunk => {
		written += chunk;
	});

	const {unmount} = render(
		<TestThemeProvider withUIState>{element}</TestThemeProvider>,
		{
			stdin: stdin as unknown as NodeJS.ReadStream,
			stdout: stdout as unknown as NodeJS.WriteStream,
			interactive: true,
			patchConsole: false,
			osc508: {name: 'test'},
		},
	);

	const send = async (input: string) => {
		stdin.write(input);
		await wait(80);
	};
	await send(SUPPORTED_AND_WANTED);

	const read = () => {
		const nodes = new Map<number, SemanticNode>();
		let root = 0;
		let focus = 0;
		for (const [, payload] of written.matchAll(UPDATE_REGEX)) {
			const update = JSON.parse(
				Buffer.from(payload ?? '', 'base64').toString(),
			) as SemanticUpdate;
			root = update.root ?? root;
			focus = update.focus ?? focus;
			for (const node of update.nodes ?? []) nodes.set(node.id, node);
		}

		// Nodes that aren't reachable from the root any more are gone.
		const reachable: SemanticNode[] = [];
		const visit = (id: number) => {
			const node = nodes.get(id);
			if (!node) return;
			reachable.push(node);
			node.children?.forEach(visit);
		};
		visit(root);
		return {nodes: reachable, focused: nodes.get(focus)};
	};

	const find = (role: string, name?: string): SemanticNode => {
		const node = read().nodes.find(
			n => n.role === role && (name === undefined || n.label === name),
		);
		if (!node) throw new Error(`no ${role} ${name ?? ''}`);
		return node;
	};

	return {
		unmount,
		send,
		find,
		findAll: (role: string) => read().nodes.filter(n => n.role === role),
		focused: () => read().focused,
		act: (node: SemanticNode, action: keyof typeof ACTION_NUMBERS) =>
			send(`\u001B[?508;4;0;${node.id};${ACTION_NUMBERS[action]}y`),
		setValue: (node: SemanticNode, value: string) =>
			send(
				`\u001B]508;t=action:node=${node.id}:do=set_value;${Buffer.from(
					JSON.stringify({value}),
				).toString('base64')}\u001B\\`,
			),
	};
}
