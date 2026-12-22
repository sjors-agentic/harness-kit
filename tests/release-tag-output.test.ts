import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { releaseTagOutput } from "../scripts/release-tag-output.mjs";

const logger = { log: () => {} };
const saved = process.env.GITHUB_OUTPUT;
let dir: string | undefined;

afterEach(() => {
	if (saved === undefined) delete process.env.GITHUB_OUTPUT;
	else process.env.GITHUB_OUTPUT = saved;
	if (dir) rmSync(dir, { recursive: true, force: true });
	dir = undefined;
});

test("records the tag semantic-release created in GITHUB_OUTPUT", () => {
	dir = mkdtempSync(path.join(tmpdir(), "release-tag-"));
	const output = path.join(dir, "output");
	writeFileSync(output, "earlier=1\n");
	process.env.GITHUB_OUTPUT = output;
	releaseTagOutput.publish({}, { nextRelease: { gitTag: "v1.14.0" }, logger });
	expect(readFileSync(output, "utf8")).toBe("earlier=1\ntag=v1.14.0\n");
});

test("writes nothing without GITHUB_OUTPUT", () => {
	delete process.env.GITHUB_OUTPUT;
	expect(() =>
		releaseTagOutput.publish(
			{},
			{ nextRelease: { gitTag: "v1.14.0" }, logger },
		),
	).not.toThrow();
});
