import { strict as assert } from "assert";
import { afterEach, test } from "node:test";

import { getGithubRunContext, getScopedOwner, isGHES } from "./github-context";

const originalRef = process.env.GITHUB_WORKFLOW_REF;

afterEach(() => {
  if (originalRef === undefined) {
    delete process.env.GITHUB_WORKFLOW_REF;
  } else {
    process.env.GITHUB_WORKFLOW_REF = originalRef;
  }
});

const cases: Array<{ name: string; ref: string | undefined; want: string }> = [
  {
    name: "branch ref",
    ref: "acme/widgets/.github/workflows/build.yml@refs/heads/main",
    want: "build.yml",
  },
  {
    name: "branch ref with slashes",
    ref: "acme/widgets/.github/workflows/build.yml@refs/heads/feature/login",
    want: "build.yml",
  },
  {
    name: "pull request ref",
    ref: "acme/widgets/.github/workflows/build.yml@refs/pull/42/merge",
    want: "build.yml",
  },
  {
    name: "simple tag ref",
    ref: "acme/widgets/.github/workflows/build.yml@refs/tags/v1.2.3",
    want: "build.yml",
  },
  {
    name: "tag containing @",
    ref: "acme/widgets/.github/workflows/build.yml@refs/tags/pkg/name@1.2.3",
    want: "build.yml",
  },
  {
    name: "branch containing @",
    ref: "acme/widgets/.github/workflows/build.yml@refs/heads/feat/a@b",
    want: "build.yml",
  },
  {
    name: "tag containing multiple @",
    ref: "acme/widgets/.github/workflows/build.yml@refs/tags/a@b@c",
    want: "build.yml",
  },
  {
    name: "yaml extension",
    ref: "acme/widgets/.github/workflows/release.yaml@refs/tags/pkg@1.0.0",
    want: "release.yaml",
  },
  {
    name: "workflow name with dashes and dots",
    ref: "acme/widgets/.github/workflows/ci-build.v2.yml@refs/heads/main",
    want: "ci-build.v2.yml",
  },
  { name: "unset ref", ref: undefined, want: "" },
];

for (const c of cases) {
  test(`workflow name: ${c.name}`, () => {
    if (c.ref === undefined) {
      delete process.env.GITHUB_WORKFLOW_REF;
    } else {
      process.env.GITHUB_WORKFLOW_REF = c.ref;
    }
    assert.equal(getGithubRunContext().workflow, c.want);
  });
}

const ghesCases: Array<{ name: string; url: string | undefined; want: boolean }> = [
  { name: "unset", url: undefined, want: false },
  { name: "empty", url: "", want: false },
  { name: "github.com", url: "https://github.com", want: false },
  { name: "github.com with trailing slash", url: "https://github.com/", want: false },
  { name: "github.com with path", url: "https://github.com/foo", want: false },
  { name: "github.com with whitespace", url: " https://github.com/ ", want: false },
  { name: "github.com uppercase", url: "https://GitHub.com", want: false },
  { name: "github.com with default port", url: "https://github.com:443/", want: false },
  { name: "github.com over http", url: "http://github.com", want: true },
  { name: "github.com with other port", url: "https://github.com:8443", want: true },
  { name: "GHES", url: "https://ghes.example.com", want: true },
  { name: "GHES with trailing slash", url: "https://ghes.example.com/", want: true },
  { name: "data residency", url: "https://acme.ghe.com", want: true },
  { name: "data residency with trailing slash", url: "https://acme.ghe.com/", want: true },
  { name: "github.com lookalike", url: "https://github.com.example.com", want: true },
  { name: "unparseable", url: "not a url", want: true },
  { name: "whitespace only", url: "   ", want: true },
  { name: "blob URL embedding github.com", url: "blob:https://github.com/fixture", want: true },
];

for (const c of ghesCases) {
  test(`isGHES: ${c.name}`, () => {
    const original = process.env.GITHUB_SERVER_URL;
    delete process.env.GITHUB_SERVER_URL;
    try {
      assert.equal(isGHES(c.url), c.want);
    } finally {
      if (original !== undefined) {
        process.env.GITHUB_SERVER_URL = original;
      }
    }
  });
}

test("isGHES reads GITHUB_SERVER_URL with a trailing slash as GitHub.com", () => {
  const original = process.env.GITHUB_SERVER_URL;
  process.env.GITHUB_SERVER_URL = "https://github.com/";
  try {
    assert.equal(isGHES(), false);
    assert.equal(getScopedOwner("acme", "", ""), "acme");
  } finally {
    if (original === undefined) {
      delete process.env.GITHUB_SERVER_URL;
    } else {
      process.env.GITHUB_SERVER_URL = original;
    }
  }
});
