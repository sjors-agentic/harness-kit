import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cleanup, script, tempDir } from "./helpers";

afterEach(cleanup);

const ROOT = path.join(import.meta.dir, "..");
const SCRIPT = path.join(ROOT, "scripts", "install-deps.sh");

/** The shell text of the install step of each published copy of the dispatch. check.yml and the GitLab template are copied or called without this repo's scripts, so each carries its own body. */
const BODIES: Record<string, string> = {
	"scripts/install-deps.sh": readFileSync(SCRIPT, "utf8"),
	".github/workflows/check.yml": (
		Bun.YAML.parse(
			readFileSync(path.join(ROOT, ".github/workflows/check.yml"), "utf8"),
		) as { jobs: { check: { steps: Array<{ name?: string; run?: string }> } } }
	).jobs.check.steps.find((step) => step.name === "Install")?.run as string,
	"templates/gitlab-deps-bump.yml": (
		Bun.YAML.parse(
			readFileSync(path.join(ROOT, "templates/gitlab-deps-bump.yml"), "utf8"),
		) as { "deps-bump": { script: string[] } }
	)["deps-bump"].script.find((line) => line.includes("bun install")) as string,
};

/** A repo with the given lockfiles, and a PATH whose bun and npm only record their arguments (and fail when asked to). */
function run(body: string, lockfiles: string[], failing?: "bun" | "npm") {
	const repo = tempDir();
	for (const lockfile of lockfiles)
		writeFileSync(path.join(repo, lockfile), "");
	const bin = tempDir();
	const log = path.join(bin, "calls.log");
	for (const tool of ["bun", "npm"]) {
		script(
			path.join(bin, tool),
			`echo "${tool} $*" >> "${log}"\n${failing === tool ? "exit 7" : "exit 0"}`,
		);
	}
	const result = Bun.spawnSync(["sh", "-c", body], {
		cwd: repo,
		env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
		stdout: "pipe",
		stderr: "pipe",
	});
	let calls: string[] = [];
	try {
		calls = readFileSync(log, "utf8").trim().split("\n");
	} catch {}
	return { code: result.exitCode, calls };
}

describe.each(Object.entries(BODIES))("%s install dispatch", (_file, body) => {
	test.each([
		["npm only", ["package-lock.json"], "npm ci"],
		["bun.lock only", ["bun.lock"], "bun install --frozen-lockfile"],
		["bun.lockb only", ["bun.lockb"], "bun install --frozen-lockfile"],
		[
			"both lockfiles",
			["package-lock.json", "bun.lock"],
			"bun install --frozen-lockfile",
		],
		["no lockfile", [], "npm ci"],
	])("%s runs exactly: %s", (_name, lockfiles, command) => {
		expect(run(body, lockfiles)).toEqual({ code: 0, calls: [command] });
	});

	test.each([
		["bun", ["bun.lock"]],
		["npm", ["package-lock.json"]],
	] as const)("a failed %s install fails the step", (tool, lockfiles) => {
		expect(run(body, [...lockfiles], tool).code).toBe(7);
	});
});
