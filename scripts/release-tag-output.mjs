// A semantic-release plugin for publish.yml: it writes the tag that this invocation created to the step's
// GITHUB_OUTPUT as `tag=vX.Y.Z`. The publish lifecycle runs only after semantic-release has created and pushed
// the tag, never on a no-op or a --dry-run, so the output is empty exactly when this run released nothing.
// A tag that merely sits on HEAD proves nothing: a release commit or a re-run leaves one there without a release.
import { appendFileSync } from "node:fs";

export const releaseTagOutput = {
	publish(_pluginConfig, { nextRelease, logger }) {
		const output = process.env.GITHUB_OUTPUT;
		if (!output) {
			logger.log(
				"GITHUB_OUTPUT is not set; not recording the tag %s",
				nextRelease.gitTag,
			);
			return;
		}
		appendFileSync(output, `tag=${nextRelease.gitTag}\n`);
		logger.log(
			"Recorded the released tag %s in GITHUB_OUTPUT",
			nextRelease.gitTag,
		);
	},
};
