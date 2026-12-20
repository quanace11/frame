"""Focused source-level regression checks for the new rig/motion presets.

These checks intentionally avoid a browser dependency; the full visual / tablet
acceptance pass remains covered by the Playwright studio tests.
"""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


def source(path):
    return (ROOT / path).read_text(encoding="utf-8")


class RigMotionPresetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.moves = source("src/js/puppet/bone-moves.js")
        cls.fight = source("src/js/puppet/fight-choreo.js")
        cls.limits = source("src/js/puppet/joint-limits.js")
        cls.rig = source("src/js/puppet/rig-studio.js")

    def test_extended_motion_presets_are_registered(self):
        for key in ("nod", "squat", "jump", "run", "guard", "punch", "kick", "sidestep"):
            with self.subTest(key=key):
                self.assertRegex(self.moves, rf"(?m)^\s*{key}: \[")

    def test_expanded_character_move_library_is_registered(self):
        for key in ("idle", "laugh", "point", "shrug", "clap", "sneak", "stumble", "sit", "stretch", "sneakpeek", "recoil", "salute", "celebrate"):
            with self.subTest(key=key):
                self.assertRegex(self.moves, rf"(?m)^\s*{key}: \[" )

    def test_martial_arts_move_pack_is_registered(self):
        for key in ("ready", "blockhigh", "blocklow", "parry", "hook", "uppercut", "backfist", "palmstrike", "roundkick", "knee", "sweep", "backstep", "lunge", "spin", "fall"):
            with self.subTest(key=key):
                self.assertRegex(self.moves, rf"(?m)^\s*{key}: \[")

    def test_motion_authoring_sanitizes_options_and_angles(self):
        self.assertIn("function bmAngles(k, bones, t, a, sp)", self.moves)
        self.assertIn("Number.isFinite(Number(t))", self.moves)
        self.assertIn("const k = BM_MOVES[o.k] ? o.k : 'talk'", self.moves)
        self.assertIn("clamp(Number.isFinite(d) ? d : 2, 0.5, 30)", self.moves)
        self.assertIn("clamp(Number.isFinite(fps0) ? fps0 : 12, 4, 30)", self.moves)

    def test_fight_templates_are_registered(self):
        for key in ("evade", "kickbox", "staff", "duel"):
            with self.subTest(key=key):
                self.assertRegex(self.fight, rf"(?m)^\s*{key}: \[")

    def test_joint_limit_presets_cover_upper_limbs(self):
        self.assertIn("p.role === 'armL' || p.role === 'armR'", self.limits)
        self.assertIn("p.role === 'legL' || p.role === 'legR'", self.limits)
        self.assertIn("JL_PIN_ROLES[p.role]", self.limits)

    def test_joint_limits_validate_and_normalize_ranges(self):
        self.assertIn("function jlRange(p)", self.limits)
        self.assertIn("Number.isFinite(a)", self.limits)
        self.assertIn("a = clamp(a, -180, 180)", self.limits)
        self.assertIn("if (a > b) [a, b] = [b, a]", self.limits)
        self.assertIn("const range = jlRange(p)", self.limits)

    def test_ik_rejects_non_finite_pointer_samples(self):
        ik = source("src/js/puppet/ik.js")
        self.assertIn("function ppIKDrag(part, target, f, flip)", ik)
        self.assertIn("Number.isFinite(Number(target.x))", ik)
        self.assertIn("Number.isFinite(Number(target.y))", ik)
        self.assertIn("if (!M || !M[part.id]) return false", ik)

    def test_secondary_motion_guards_invalid_timeline_samples(self):
        secondary = source("src/js/puppet/secondary.js")
        self.assertIn("!Number.isInteger(w.i)", secondary)
        self.assertIn("if (!Number.isFinite(tIn)) return null", secondary)
        self.assertIn("const rev = S.frames.map", secondary)
        self.assertIn("if (!Number.isFinite(acc)) acc = 0", secondary)

    def test_rig_validation_is_non_mutating_and_exposed(self):
        self.assertIn("function rsValidateRig()", self.rig)
        self.assertIn("function rsValidate()", self.rig)
        self.assertIn("data-rsa=\"validate\"", self.rig)
        self.assertIn("Không tự sửa dữ liệu", self.rig)


if __name__ == "__main__":
    unittest.main()
