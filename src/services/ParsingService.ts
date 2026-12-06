"use strict";

import Bot from "../../main";
import { Message } from "discord.js";

class ParsingService {
	client: Bot;
	constructor(client: Bot) {
		this.client = client;
	}

	async handle(message: Message) {
		if (message.author.bot) return;
		const channel = message.channel;
		if (!channel.isSendable()) return;

		// channel.sendTyping(); // can't stop it manually if no message is to be sent

		// Only 1 parsing for now
		//this.client.logger.info(`Parsing ${parsing} executed by ${ctx.author.username}`);
		const s = await linkIssuePR(message);
		if (s) channel.send(s);
	}
}

const linkIssuePR = async (message: Message): Promise<string | null> => {
	const regexIssuePR = new RegExp(/\b([\w-.]+#\d+)\b/, "g");
	const matches = message.content.match(regexIssuePR);
	if (!matches) return null;
	switch (matches.length) {
		case 1:
			return await toGitHubLink(matches[0]);
		default:
			return await Promise.all(matches.map(async match => `* ${await toGitHubLink(match)}`)).then(x =>
				x.join("\n")
			);
	}
};

const toGitHubLink = async (s: string) => {
	const [repository, number] = s.split("#");
	// See https://docs.github.com/en/rest/pulls/pulls?apiVersion=2026-03-10#get-a-pull-request
	const res = await fetch(`https://api.github.com/repos/aeecleclair/${repository}/pulls/${number}`, {
		headers: {
			accept: "application/vnd.github+json",
			authorization: process.env.GITHUB_TOKEN ? `Bearer ${process.env.GITHUB_TOKEN}` : undefined,
			"X-GitHub-Api-Version": "2026-03-10"
		}
	});
	if (res.status >= 400) return `[${s}](https://github.com/aeecleclair/${repository}/pull/${number})`;
	const PR = await res.json();
	return `${stateEmoji(PR)} [${s} - ${PR.title}](<${PR.html_url}>) (+${PR.additions} -${PR.deletions}) par ${PR.user.login}`;
};

const stateEmoji = (PR: { state: "open" | "closed"; draft: boolean; merged: boolean }) => {
	switch (PR.state) {
		case "open":
			if (PR.draft) return "<:draft:1578791242655858838>";
			return "<:open:1578791136544301248>";
		case "closed":
			if (PR.merged) return "<:merged:1578791911706075227>";
			return "<:closed:1578791195176337549>";
		default:
			return "cow";
	}
};

export default ParsingService;
