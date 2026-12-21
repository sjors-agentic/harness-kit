// Library entry: the generator functions the CLI wraps, for tests and tooling.
export {
	CONFIG_FILE,
	type Config,
	findRoot,
	type Harness,
	type Kind,
	KNOWN_HARNESSES,
	KNOWN_KINDS,
	loadConfig,
	type Prerequisite,
	resolveConfig,
} from "./config";
export {
	assertSemver,
	bareImports,
	type Drift,
	drift,
	type HarnessInventory,
	type Output,
	type Plugin,
	type PluginOption,
	readPlugin,
	readPlugins,
	render,
	stampVersion,
	write,
} from "./generate";
export {
	RUNTIME_MODULE_NAMES,
	RUNTIME_MODULES,
	type RuntimeModuleName,
	resolveRuntime,
} from "./runtime";
export {
	compareVersions,
	type Exec,
	PACKAGE_NAME,
	pinnedVersion,
	type UpdateResult,
	update,
} from "./update";
export { type ValidateOptions, validateClaude } from "./validate-claude";
export {
	piNameProblems,
	piPackageProblems,
	prerequisiteProblems,
	validatePi,
} from "./validate-pi";
export { workflowRefWarnings } from "./workflow-refs";
