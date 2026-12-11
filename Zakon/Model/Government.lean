import Zakon.Kernel.Cite
import Zakon.Const
/-!
# Who chooses the Prime Minister?

Article 111: the President nominates; the State Duma votes; "после трехкратного
отклонения", after three rejections, the President appoints. The text does not say the
three nominees must be different people. In 1998 the same man was nominated twice.

Under the 1993 text, after three rejections the President also "распускает
Государственную Думу", dissolves it: the Duma's resistance cost it its seats. Since 2020
the President "вправе распустить", may dissolve it.

So under both texts the Duma can delay but not decide: whatever it votes, the President's
nominee is Prime Minister within three rounds. What changed in 2020 is the price of saying
no, which moved from certain dissolution to dissolution at the President's choice.
-/

namespace Zakon.Government

cite consent_1993 : a111 at 19931225 says "назначается Президентом Российской Федерации с согласия Государственной Думы"
cite must_dissolve : a111 at 19931225 says "назначает Председателя Правительства Российской Федерации, распускает Государственную Думу и назначает новые выборы"
cite may_dissolve : a111 at 20200704 says "В этом случае Президент Российской Федерации вправе распустить Государственную Думу"
/-- Since 2020 a Prime Minister appointed over three refusals is also safe from a vote of no
confidence for a year. -/
cite year_of_grace : a117 at 20200704 says "а также в течение года после назначения Председателя Правительства Российской Федерации в соответствии с частью 4 статьи 111"

inductive Version | y1993 | y2020
  deriving DecidableEq, Repr

inductive Dissolution | none | must | may
  deriving DecidableEq, Repr

structure Outcome (P : Type) where
  pm : P
  rounds : Nat
  dissolution : Dissolution

/-- The Duma's vote on the `k`-th nomination, `true` for consent. -/
abbrev Duma := Nat → Bool

/-- The President nominates `nominee k` in round `k`; after three refusals he appoints `pick`. -/
def form {P : Type} (v : Version) (nominee : Nat → P) (pick : P) (duma : Duma) : Outcome P :=
  if duma 0 then ⟨nominee 0, 1, .none⟩
  else if duma 1 then ⟨nominee 1, 2, .none⟩
  else if duma 2 then ⟨nominee 2, 3, .none⟩
  else ⟨pick, 3, match v with | .y1993 => .must | .y2020 => .may⟩

/-- **The Duma can delay, not decide.** If the President nominates the same person each time,
that person is Prime Minister, whatever the Duma votes, under either text. -/
theorem president_decides {P : Type} (v : Version) (p : P) (duma : Duma) :
    (form v (fun _ => p) p duma).pm = p := by
  unfold form; split <;> (try split) <;> (try split) <;> rfl

/-- Within three rounds. -/
theorem within_three {P : Type} (v : Version) (n : Nat → P) (p : P) (duma : Duma) :
    (form v n p duma).rounds ≤ 3 := by
  unfold form; split <;> (try split) <;> (try split) <;> simp

/-- In 1993 three refusals cost the Duma its seats; since 2020 only if the President wishes. -/
theorem price_of_refusal {P : Type} (n : Nat → P) (p : P) :
    (form .y1993 n p (fun _ => false)).dissolution = .must ∧
    (form .y2020 n p (fun _ => false)).dissolution = .may := by
  simp [form]

/-- The only way the Duma's votes matter at all is if the President nominates someone else. -/
theorem duma_matters_only_if {P : Type} (v : Version) (n : Nat → P) (p : P) (duma : Duma)
    (h : (form v n p duma).pm ≠ p) : ∃ k, k < 3 ∧ n k ≠ p := by
  unfold form at h
  split at h
  · exact ⟨0, by decide, h⟩
  · split at h
    · exact ⟨1, by decide, h⟩
    · split at h
      · exact ⟨2, by decide, h⟩
      · exact absurd rfl h

end Zakon.Government
