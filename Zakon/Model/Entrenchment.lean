import Zakon.Kernel.Cite
import Zakon.Const
/-!
# Can the rule on amendment be amended away?

In 1947 Kurt Gödel told a judge he had found a way to turn the United States into a
dictatorship without breaking its constitution. The usual reading is a two-step: first
amend the amending clause, then do what it used to forbid. India's Constitution let
Parliament try exactly that in the 1970s, and the Supreme Court had to stop it.

Russia's drafters wrote the answer into the text. Article 135 says chapters 1, 2 and 9
"не могут быть пересмотрены Федеральным Собранием", cannot be revised by the Federal
Assembly. Article 135 itself stands in chapter 9. So the rule protects the chapter that
holds the rule.

The theorem `stands_iff` says this is exactly what is needed: a list of protected
chapters survives every sequence of amendments the Federal Assembly can lawfully make
**if and only if** it protects the chapter that holds the list. Nothing else will do, and
article 135 does it.
-/

namespace Zakon.Entrenchment

cite not_by_parliament : a135 at 19931225 says "Положения глав 1, 2 и 9 Конституции Российской Федерации не могут быть пересмотрены Федеральным Собранием."
cite assembly_needs_a_law : a135 at 19931225 says "то в соответствии с федеральным конституционным законом созывается Конституционное Собрание"

/-- Article 135 stands in chapter 9, one of the chapters it protects. -/
theorem rule_in_its_own_chapter : a135.chapter = 9 := by decide

/-- And no instrument has ever changed a word of chapters 1, 2 or 9. -/
theorem never_touched : (ch1 ++ ch2 ++ ch9).all Article.untouched = true := by decide +kernel

/-- A constitution, as far as this question goes: which version of each chapter is in force. -/
abbrev State := Nat → Nat

/-- Which chapters are protected, as the version of the rule's chapter says. -/
abbrev Rule := Nat → Nat → Bool

/-- An amendment the Federal Assembly may make: it leaves every protected chapter as it was.
`home` is the chapter that holds the rule. -/
def Lawful (rule : Rule) (home : Nat) (s s' : State) : Prop :=
  ∀ ch, rule (s home) ch = true → s' ch = s ch

inductive Reach (rule : Rule) (home : Nat) : State → State → Prop
  | refl (s) : Reach rule home s s
  | step {a b c} : Reach rule home a b → Lawful rule home b c → Reach rule home a c

/-- What the rule protects in `s` is still there after any sequence of lawful amendments. -/
def Stands (rule : Rule) (home : Nat) (s : State) : Prop :=
  ∀ s', Reach rule home s s' → ∀ ch, rule (s home) ch = true → s' ch = s ch

/-- If the rule protects its own chapter, it holds forever. -/
theorem stands_of_self (rule : Rule) (home : Nat) (s : State) (h : rule (s home) home = true) :
    Stands rule home s := by
  intro s' hr
  induction hr with
  | refl => intro _ _; rfl
  | @step b c _ hl ih =>
    have hb : b home = s home := ih home h
    intro ch hch
    rw [hl ch (by rw [hb]; exact hch), ih ch hch]

/-- If it does not, and the rule's chapter could be rewritten to protect nothing, two lawful
steps undo any protection: first rewrite the rule, then the chapter it guarded. -/
theorem two_step (rule : Rule) (home : Nat) (s : State) (v : Nat) (hv : v ≠ s home)
    (h : rule (s home) home = false) (hnone : ∀ ch, rule v ch = false)
    (ch : Nat) (hch : ch ≠ home) (hp : rule (s home) ch = true) : ¬ Stands rule home s := by
  intro hs
  let s1 : State := fun c => if c = home then v else s c
  let s2 : State := fun c => if c = ch then s c + 1 else s1 c
  have l1 : Lawful rule home s s1 := by
    intro c hc
    have : c ≠ home := by intro e; subst e; rw [h] at hc; cases hc
    simp [s1, this]
  have l2 : Lawful rule home s1 s2 := by
    intro c hc
    have : s1 home = v := by simp [s1]
    rw [this, hnone] at hc; cases hc
  have r : Reach rule home s s2 := .step (.step (.refl s) l1) l2
  have := hs s2 r ch hp
  simp [s2] at this

/-- **Exactly when the rule protects its own chapter**, given that the rule's chapter could be
rewritten to protect nothing and the rule protects some other chapter. -/
theorem stands_iff (rule : Rule) (home : Nat) (s : State) (v : Nat) (hv : v ≠ s home)
    (hnone : ∀ ch, rule v ch = false) (ch : Nat) (hch : ch ≠ home) (hp : rule (s home) ch = true) :
    Stands rule home s ↔ rule (s home) home = true := by
  constructor
  · intro hs
    cases e : rule (s home) home
    · exact absurd hs (two_step rule home s v hv e hnone ch hch hp)
    · rfl
  · exact stands_of_self rule home s

/-! ## Article 135

Version 0 of chapter 9 is the text of 1993, which is still the text today; it protects
chapters 1, 2 and 9. Any other version stands for a hypothetical rewrite that protects
nothing. -/

def art135 : Rule := fun v ch => v == 0 && (ch == 1 || ch == 2 || ch == 9)

def y1993 : State := fun _ => 0

theorem art135_protects_itself : art135 (y1993 9) 9 = true := rfl

/-- Chapters 1, 2 and 9 stay as they are under any sequence of amendments the Federal
Assembly can lawfully make. -/
theorem art135_stands : Stands art135 9 y1993 := stands_of_self _ _ _ art135_protects_itself

/-- Had article 135 stood in chapter 8, two steps would have been enough. -/
theorem art135_elsewhere : ¬ Stands (fun v ch => v == 0 && (ch == 1 || ch == 2 || ch == 9)) 8 y1993 := by
  intro hs
  have := (stands_iff _ 8 y1993 1 (by decide) (fun ch => by simp) 1 (by decide) (by decide)).1 hs
  simp [y1993] at this

end Zakon.Entrenchment
