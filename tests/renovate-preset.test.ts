import { describe, expect, test } from "bun:test"
import preset from "../default.json"

type Manager = { customType: string; managerFilePatterns: string[]; matchStrings: string[]; datasourceTemplate: string; versioningTemplate: string }
const managers = preset.customManagers as Manager[]
const byDatasource = (name: string): Manager => {
  const found = managers.find((m) => m.datasourceTemplate === name)
  if (!found) throw new Error(`no custom manager for ${name}`)
  return found
}
const workflowRefs = byDatasource("github-tags")
const packageVersions = byDatasource("npm")

// Renovate's (?<name>...) groups are valid JS; Renovate also scans each file with the global flag.
const capture = (manager: Manager, text: string) =>
  manager.matchStrings.flatMap((source) => [...text.matchAll(new RegExp(source, "g"))].map((match) => ({ ...match.groups })))

describe("renovate preset: Markdown managers", () => {
  test("both managers scan Markdown, with the datasource of what they match", () => {
    expect(managers).toHaveLength(2)
    for (const manager of managers) {
      expect(manager.customType).toBe("regex")
      expect(manager.managerFilePatterns).toEqual(["**/*.md"])
      expect(manager.versioningTemplate).toBe("semver")
    }
    expect(workflowRefs.datasourceTemplate).toBe("github-tags")
    expect(packageVersions.datasourceTemplate).toBe("npm")
  })

  test("the harness-kit group takes the regex managers' updates", () => {
    const rule = preset.packageRules.find((r) => r.groupName === "harness-kit")
    expect(rule?.matchManagers).toContain("custom.regex")
    expect(rule?.matchPackageNames).toEqual(["@srobroek/harness-kit", "sjors-agentic/harness-kit", "srobroek/harness-kit"])
  })

  test.each(["bun", "npm"])("the harness-kit group also takes the %s manager's pin of the package, so bun.lock and package-lock.json repos both move with the workflows", (manager) => {
    const rule = preset.packageRules.find((r) => r.groupName === "harness-kit")
    expect(rule?.matchManagers).toContain(manager)
  })

  test("a workflow ref yields the repo and the tag with its v", () => {
    const text = "    uses: sjors-agentic/harness-kit/.github/workflows/check.yml@v1.4.0\n    uses: sjors-agentic/harness-kit/.github/workflows/release.yml@v12.0.10"
    expect(capture(workflowRefs, text)).toEqual([
      { depName: "sjors-agentic/harness-kit", currentValue: "v1.4.0" },
      { depName: "sjors-agentic/harness-kit", currentValue: "v12.0.10" },
    ])
  })

  test("a workflow ref that still names the old owner is matched too", () => {
    const text = "    uses: srobroek/harness-kit/.github/workflows/check.yml@v1.4.0"
    expect(capture(workflowRefs, text)).toEqual([{ depName: "srobroek/harness-kit", currentValue: "v1.4.0" }])
  })

  test.each([
    ["the placeholder", "uses: sjors-agentic/harness-kit/.github/workflows/check.yml@vX.Y.Z"],
    ["another owner", "uses: other/harness-kit/.github/workflows/check.yml@v1.4.0"],
    ["another action", "uses: actions/checkout@v4.1.0"],
    ["a ref that is not a release tag", "uses: sjors-agentic/harness-kit/.github/workflows/check.yml@main"],
    ["a tag without patch", "uses: sjors-agentic/harness-kit/.github/workflows/check.yml@v1.4"],
  ])("a workflow ref is not matched: %s", (_name, line) => {
    expect(capture(workflowRefs, line)).toEqual([])
  })

  test("a package version yields the package and the bare version", () => {
    const text = 'Run `npm i @srobroek/harness-kit@1.4.0`.\n{ "devDependencies": { "@srobroek/harness-kit": "1.4.0" } }'
    expect(capture(packageVersions, text)).toEqual([
      { depName: "@srobroek/harness-kit", currentValue: "1.4.0" },
      { depName: "@srobroek/harness-kit", currentValue: "1.4.0" },
    ])
  })

  test.each([
    ["an import specifier", 'import { createFakeContext } from "@srobroek/harness-kit/testing"'],
    ["a subpath file", "extends @srobroek/harness-kit/tsconfig.base.json"],
    ["the package with no version", "npm install --save-dev @srobroek/harness-kit"],
    ["the placeholder", '{ "@srobroek/harness-kit": "X.Y.Z" }'],
    ["a range", '{ "@srobroek/harness-kit": "^1.4.0" }'],
    ["another scope", "npm i @other/harness-kit@1.4.0"],
    ["a workflow ref", "uses: sjors-agentic/harness-kit/.github/workflows/check.yml@v1.4.0"],
    ["the commit-message form", "chore(deps): bump @srobroek/harness-kit to 1.4.0"],
  ])("a package version is not matched: %s", (_name, line) => {
    expect(capture(packageVersions, line)).toEqual([])
  })
})

type Rule = {
  matchUpdateTypes?: string[]
  matchPackageNames?: string[]
  matchCurrentVersion?: string
  rangeStrategy?: string
  automerge?: boolean
  enabled?: boolean
  labels?: string[]
  addLabels?: string[]
  groupName?: string
}
const rules = preset.packageRules as Rule[]

describe("renovate preset: the shared ci-workflows preset owns the common rules", () => {
  test("it extends the shared preset and nothing else", () => {
    expect(preset.extends).toEqual(["github>sjors-agentic/ci-workflows//renovate/default"])
  })

  test.each(["labels", "addLabels", "automerge", "vulnerabilityAlerts", "schedule", "timezone", "minimumReleaseAge", "lockFileMaintenance", "postUpdateOptions"])(
    "it does not repeat the shared preset's %s",
    (key) => {
      expect(preset).not.toHaveProperty(key)
    },
  )

  test("no rule sets labels: the shared preset's routine, major and security labels stay intact", () => {
    expect(rules.filter((r) => r.labels !== undefined || r.addLabels !== undefined)).toEqual([])
  })

  test("no rule automerges or restricts update types: the shared preset's version rules apply", () => {
    expect(rules.filter((r) => r.automerge === true || r.matchUpdateTypes !== undefined)).toEqual([])
  })

  test("the last rule that sets automerge turns it off for the harness-kit packages and @opencode/*", () => {
    const last = [...rules].reverse().find((r) => r.automerge !== undefined)
    expect(last).toMatchObject({ automerge: false })
    expect(last?.matchPackageNames).toEqual(["@srobroek/harness-kit", "sjors-agentic/harness-kit", "srobroek/harness-kit", "@opencode/**"])
  })

  test("the @opencode/* group takes stable versions only, so a 0.x update keeps its own branch and labels", () => {
    const rule = rules.find((r) => r.groupName === "opencode") as (Rule & { matchCurrentVersion?: string }) | undefined
    const pattern = rule?.matchCurrentVersion
    expect(pattern?.startsWith("!/")).toBe(true)
    const re = new RegExp(pattern?.slice(2, -1) ?? "")
    for (const zeroX of ["0.4.0", "v0.4.0", "^0.4.0", "0"]) expect(re.test(zeroX)).toBe(true)
    for (const stable of ["1.0.0", "v1.2.3", "^10.0.0"]) expect(re.test(stable)).toBe(false)
  })

  test("the host modules are disabled, so the host catalog sets their versions", () => {
    const rule = rules.find((r) => r.enabled === false)
    expect(rule?.matchPackageNames).toEqual(["@opentui/**", "solid-js"])
  })
})

describe("renovate preset: the bun manager follows the npm rules", () => {
  test("only the two harness-kit rules name managers, so every other rule covers bun and npm alike", () => {
    const restricted = (preset.packageRules as (Rule & { matchManagers?: string[] })[]).filter((r) => r.matchManagers)
    expect(restricted).toHaveLength(2)
    expect(restricted.map((r) => r.groupName ?? r.rangeStrategy)).toEqual(["pin", "harness-kit"])
    for (const rule of restricted) expect(rule.matchManagers).toEqual(expect.arrayContaining(["bun", "npm"]))
  })

  test("rule order: pin, group, opencode group, disabled host modules, never-automerge last", () => {
    const order = rules.map((r) =>
      r.groupName === "harness-kit"
        ? "harness-kit group"
        : r.rangeStrategy === "pin"
          ? "harness-kit pin"
          : r.groupName === "opencode"
            ? "opencode group"
            : r.enabled === false
              ? "disabled"
              : r.automerge === false
                ? "never automerge"
                : "other",
    )
    expect(order).toEqual(["harness-kit pin", "harness-kit group", "opencode group", "disabled", "never automerge"])
  })
})
