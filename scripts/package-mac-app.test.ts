import { describe, expect, test } from "bun:test";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  applyVideoXUrlTypesToPlist,
  BUNDLE_ID,
  buildVideoXBundleUrlTypes,
  parseCodeSigningIdentities,
  PREFERRED_LOCAL_CERT_NAME,
  renderVideoXIconPng,
  selectCodeSigningIdentity,
  VIDEOX_URL_SCHEME,
} from "./package-mac-app";

const execFileAsync = promisify(execFile);

describe("package-mac-app code signing identity resolution", () => {
  test("parses valid and untrusted keychain identities and deduplicates by SHA-1", () => {
    const sample = `
Policy: Code Signing
  Matching identities
  1) AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA "${PREFERRED_LOCAL_CERT_NAME}" (CSSMERR_TP_NOT_TRUSTED)
  2) BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB "Apple Development: dev@example.com (TEAM123)"
     2 identities found

  Valid identities only
  1) BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB "Apple Development: dev@example.com (TEAM123)"
     1 valid identities found
`;

    const parsed = parseCodeSigningIdentities(sample);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      sha1: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      name: PREFERRED_LOCAL_CERT_NAME,
      flags: "CSSMERR_TP_NOT_TRUSTED",
    });
    expect(parsed[1]).toEqual({
      sha1: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
      name: "Apple Development: dev@example.com (TEAM123)",
      flags: null,
    });
  });

  test("prefers VideoX Local Dev valid identity over Apple Development and supports env override", () => {
    const valid = [
      {
        sha1: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
        name: "Apple Development: dev@example.com (TEAM123)",
        flags: null,
      },
      {
        sha1: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        name: PREFERRED_LOCAL_CERT_NAME,
        flags: null,
      },
    ];

    const autoSelected = selectCodeSigningIdentity({ validIdentities: valid });
    expect(autoSelected).toEqual({
      signArg: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      label: `${PREFERRED_LOCAL_CERT_NAME} (AAAAAAAA)`,
      isAdHoc: false,
      source: "keychain-valid",
    });

    const forcedAdHoc = selectCodeSigningIdentity({
      envIdentity: "-",
      validIdentities: valid,
    });
    expect(forcedAdHoc.isAdHoc).toBe(true);
    expect(forcedAdHoc.source).toBe("env");

    const explicitByName = selectCodeSigningIdentity({
      envIdentity: "Apple Development: dev@example.com (TEAM123)",
      validIdentities: valid,
    });
    expect(explicitByName.signArg).toBe("BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB");
    expect(explicitByName.source).toBe("env");
  });

  test("uses local self-signed VideoX Local Dev cert even when untrusted, while ignoring revoked/expired certs", () => {
    const untrustedLocal = [
      {
        sha1: "CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC",
        name: PREFERRED_LOCAL_CERT_NAME,
        flags: "CSSMERR_TP_NOT_TRUSTED",
      },
    ];
    const selected = selectCodeSigningIdentity({
      validIdentities: [],
      allIdentities: untrustedLocal,
    });
    expect(selected).toEqual({
      signArg: "CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC",
      label: `${PREFERRED_LOCAL_CERT_NAME} (CCCCCCCC)`,
      isAdHoc: false,
      source: "keychain-local-untrusted",
    });

    const expiredLocal = [
      {
        sha1: "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD",
        name: PREFERRED_LOCAL_CERT_NAME,
        flags: "CSSMERR_TP_CERT_EXPIRED",
      },
    ];
    const fallback = selectCodeSigningIdentity({
      validIdentities: [],
      allIdentities: expiredLocal,
    });
    expect(fallback.isAdHoc).toBe(true);
    expect(fallback.source).toBe("adhoc");

    const envWithExpiredFirst = selectCodeSigningIdentity({
      envIdentity: PREFERRED_LOCAL_CERT_NAME,
      validIdentities: [],
      allIdentities: [
        {
          sha1: "1111111111111111111111111111111111111111",
          name: PREFERRED_LOCAL_CERT_NAME,
          flags: "CSSMERR_TP_CERT_EXPIRED",
        },
        {
          sha1: "2222222222222222222222222222222222222222",
          name: PREFERRED_LOCAL_CERT_NAME,
          flags: "CSSMERR_TP_NOT_TRUSTED",
        },
      ],
    });
    expect(envWithExpiredFirst.signArg).toBe("2222222222222222222222222222222222222222");
  });
});

describe("package-mac-app Info.plist & icon generation", () => {
  test("builds VideoX CFBundleURLTypes entry and valid PNG icon buffer", () => {
    expect(buildVideoXBundleUrlTypes()).toEqual([
      {
        CFBundleTypeRole: "Viewer",
        CFBundleURLName: BUNDLE_ID,
        CFBundleURLSchemes: [VIDEOX_URL_SCHEME],
      },
    ]);

    const png = renderVideoXIconPng(64);
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.readUInt32BE(16)).toBe(64);
    expect(png.readUInt32BE(20)).toBe(64);
  });

  test("writes valid VideoX CFBundleURLTypes into a real macOS Info.plist", async () => {
    if (process.platform !== "darwin") return;
    const dir = await mkdtemp(join(tmpdir(), "videox-plist-"));
    try {
      const plistPath = join(dir, "Info.plist");
      await writeFile(
        plistPath,
        `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>${BUNDLE_ID}</string>
</dict>
</plist>
`,
        "utf8",
      );

      await applyVideoXUrlTypesToPlist(plistPath);
      await execFileAsync("/usr/bin/plutil", ["-lint", plistPath]);
      const { stdout } = await execFileAsync("/usr/bin/plutil", [
        "-convert",
        "json",
        "-o",
        "-",
        plistPath,
      ]);
      const parsed = JSON.parse(stdout) as {
        CFBundleURLTypes?: Array<{
          CFBundleTypeRole: string;
          CFBundleURLName: string;
          CFBundleURLSchemes: string[];
        }>;
      };
      expect(parsed.CFBundleURLTypes).toEqual([
        {
          CFBundleTypeRole: "Viewer",
          CFBundleURLName: "com.videox.desktop",
          CFBundleURLSchemes: ["videox"],
        },
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
