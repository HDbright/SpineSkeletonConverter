// npm install --no-save @esotericsoftware/spine-core@4.3.17
// node tools/test-binary43.mjs path/to/SpineSkeletonDataConverter
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SkeletonBinary, AtlasAttachmentLoader, TextureAtlas } from "@esotericsoftware/spine-core";

const exe = process.argv[2];
assert.ok(exe, "Pass the converter executable path");
const dir = mkdtempSync(join(tmpdir(), "spine43-"));
const reader = new SkeletonBinary(new AtlasAttachmentLoader(new TextureAtlas("")));
const bones = [
    { name: "root" },
    { name: "arm", parent: "root", length: 12.5 },
    { name: "leg", parent: "root", length: 8 },
    { name: "target", parent: "root", x: 10 }
];
const ik = [
    { name: "second", bones: ["leg"], target: "target", order: 1, mix: 0.5 },
    { name: "first", bones: ["arm"], target: "target", order: 0, bendPositive: false, uniform: true }
];

try {
    const src = join(dir, "fixture.json");
    const dst = join(dir, "converted.skel");
    const copy = join(dir, "roundtrip.skel");
    for (const fps of [30, 60]) {
        for (const constraints of [[], ik]) {
            writeFileSync(src, JSON.stringify({
                skeleton: { spine: "3.8.99", fps },
                bones, ik: constraints,
                animations: {
                    move: { bones: { arm: { rotate: [{ time: 0 }, { time: 1, angle: 15 }] } } },
                    rest: {}
                }
            }));
            execFileSync(exe, [src, dst, "-v", "4.3.2"]);
            const bytes = readFileSync(dst);
            const data = reader.readSkeletonData(new Uint8Array(bytes));
            assert.equal(data.bones[1].length, 12.5);
            assert.deepEqual(data.animations.map(a => a.name), ["move", "rest"]);
            assert.equal(data.animations[0].duration, 1);
            assert.equal(data.constraints.length, constraints.length);
            if (constraints.length) {
                assert.deepEqual(data.constraints.map(c => c.name), ["first", "second"]);
                assert.equal(data.constraints[0].setupPose.bendDirection, -1);
                assert.equal(data.constraints[0].scaleYMode, 1);
                assert.equal(data.constraints[1].setupPose.mix, 0.5);
            }
            execFileSync(exe, [dst, copy, "-v", "4.3.2"]);
            assert.deepEqual(readFileSync(copy), bytes);
        }
    }
} finally {
    rmSync(dir, { recursive: true, force: true });
}
