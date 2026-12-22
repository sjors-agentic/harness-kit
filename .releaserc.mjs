// harness-kit's own release: tags vX.Y.Z, writes the changelog and the version, and creates the GitHub release.
// HARNESS_KIT_NPM_PUBLISH=false tags and releases without publishing. publish.yml sets it and publishes the tag
// with sjors-agentic/ci-workflows' publish-npm action; release-dry-run sets it too.
import { releaseTagOutput } from "./scripts/release-tag-output.mjs";

export default {
	branches: ["main"],
	tagFormat: "v${version}",
	plugins: [
		["@semantic-release/commit-analyzer", { preset: "conventionalcommits" }],
		[
			"@semantic-release/release-notes-generator",
			{ preset: "conventionalcommits" },
		],
		["@semantic-release/changelog", { changelogFile: "CHANGELOG.md" }],
		[
			"@semantic-release/npm",
			{ npmPublish: process.env.HARNESS_KIT_NPM_PUBLISH !== "false" },
		],
		[
			"@semantic-release/git",
			{
				assets: ["CHANGELOG.md", "package.json"],
				message:
					"chore(release): ${nextRelease.gitTag} [skip ci]\n\n${nextRelease.notes}",
			},
		],
		"@semantic-release/github",
		// Last, so the tag is recorded only when the release and the GitHub release succeeded.
		releaseTagOutput,
	],
};
