import Zakon.Const
/-!
# How many subjects?

Article 65 lists the subjects of the Federation, one category to a line. The number matters
beyond the list: an amendment to chapters 3 to 8 needs the legislatures of two thirds of the
subjects (article 136), and the Federation Council has two senators for each (article 95).
So the kernel counts the list itself, on any day, from the words of article 65.
-/
namespace Zakon

/-- Subjects in part 1 of article 65: one per line, plus one per comma or "и" inside a line. -/
def subjects (t : Text) : Nat :=
  let p := t.before txt!"\n2. "
  let body : Text := match p.find txt!":\n" with | some i => ⟨p.len - (i + 2), p.code / 256 ^ (i + 2)⟩ | none => p
  body.count txt!", " + body.count txt!" и " + body.count txt!"\n" + 1

def subjectsOn (d : Day) : Nat := subjects ((a65.on d).getD Text.empty)

/-- The smallest whole number that is at least two thirds of `n`. -/
def twoThirds (n : Nat) : Nat := (2 * n + 2) / 3

theorem twoThirds_spec (n k : Nat) : twoThirds n ≤ k ↔ 2 * n ≤ 3 * k := by unfold twoThirds; omega

/-- 89 in 1993, six mergers down to 83 by March 2008, 85 from April 2014, 89 from October 2022. -/
theorem counts :
    [19931225, 20051201, 20070101, 20070701, 20080101, 20080301, 20140401, 20221005].map subjectsOn =
    [89, 88, 86, 85, 84, 83, 85, 89] := by decide +kernel

/-- The count is the same on every day between those changes that the history records. -/
theorem quiet_years : subjectsOn 20000101 = 89 ∧ subjectsOn 20120101 = 83 ∧ subjectsOn 20200704 = 85 := by decide +kernel

end Zakon
