import Zakon.Kernel.Cite
import Zakon.Const
/-!
# How long can one person be President?

Three texts of article 81 answer differently.

* 1993, part 3: "не более двух сроков подряд", not more than two terms *in a row*.
  A person who steps aside for one term may come back, and nothing limits how often.
* 2020, part 3: the word "подряд" is gone: not more than two terms, full stop.
* 2020, part 3.1: the limit applies to a person who "занимавшему и (или) занимающему",
  held or holds, the office "без учета числа сроков", without counting the terms they
  held when the amendment came into force.

A career is a list of successive presidential terms, oldest first, each either held by
the person or not. The rules become three tests of such a list, and the questions become
theorems: the 1993 rule bounds nothing, the 2020 rule bounds everyone at two terms, and
part 3.1 lets the person who was President on 4 July 2020 serve to 2036.

This is a model of the words, not a statement about what any court would hold.
-/

namespace Zakon.Terms

/-! ## The words -/

cite four_years : a81 at 19931225 says "избирается на четыре года"
cite in_a_row : a81 at 19931225 says "более двух сроков подряд."
cite six_years : a81 at 20081231 says "избирается сроком на шесть лет"
cite two_terms : a81 at 20200704 says "более двух сроков.\n3.1."
cite held_or_holds : a81 at 20200704 says "применяется к лицу, занимавшему и (или) занимающему должность Президента Российской Федерации, без учета числа сроков"

/-- In 2020 the word "подряд" left article 81. -/
theorem in_a_row_gone : a81.speaks 20200704 txt!"подряд" = false := by decide +kernel

/-- The 2008 law applies the six-year term only to a President elected after it came into force. -/
theorem six_years_from_2012 : law2008_6fkz.words.contains (txt!"которые избраны после его вступления в силу").fold = true := by
  decide +kernel

/-! ## The rules as tests of a career -/

abbrev Career := List Bool

def held (c : Career) : Nat := c.countP id

/-- 1993: no three terms in a row. -/
def inARow : Career → Bool
  | a :: b :: c :: rest => !(a && b && c) && inARow (b :: c :: rest)
  | _ => true

/-- 2020, part 3: two terms at most. -/
def atMostTwo (c : Career) : Bool := Nat.ble (held c) 2

/-- 2020, part 3.1: for a person who held the office before the amendment, terms up to and
including the one running when it came into force (term number `k`, counting from 0) are
not counted. -/
def withReset (k : Nat) (c : Career) : Bool := Nat.ble (held (c.drop (k + 1))) 2

theorem inARow_false (r : Career) : inARow (false :: r) = inARow r := by
  match r with
  | [] => rfl
  | [_] => rfl
  | b :: c :: r' => simp [inARow]

theorem inARow_tf (r : Career) : inARow (true :: false :: r) = inARow r := by
  match r with
  | [] => rfl
  | x :: r' =>
    show (!(true && false && x) && inARow (false :: x :: r')) = inARow (x :: r')
    rw [inARow_false]; simp

/-- Two terms on, one off, `n` times over. -/
def tandem : Nat → Career
  | 0 => []
  | n + 1 => true :: true :: false :: tandem n

theorem tandem_inARow : ∀ n, inARow (tandem n) = true
  | 0 => rfl
  | n + 1 => by
    have h := tandem_inARow n
    simp only [tandem, inARow, Bool.and_false, Bool.not_false, Bool.true_and, inARow_tf, h]

theorem tandem_held : ∀ n, held (tandem n) = 2 * n
  | 0 => rfl
  | n + 1 => by
    simp only [tandem, held, List.countP_cons, id] at *
    have := tandem_held n
    simp only [held, id] at this
    simp [this]; omega

/-- **Under the 1993 text there is no limit.** For any number of terms, some career obeys
"not more than two terms in a row" and holds at least that many. -/
theorem no_limit_1993 (n : Nat) : ∃ c, inARow c = true ∧ n ≤ held c :=
  ⟨tandem n, tandem_inARow n, by rw [tandem_held]; omega⟩

/-- Under the 2020 text, without part 3.1, nobody holds more than two terms. -/
theorem limit_2020 (c : Career) (h : atMostTwo c = true) : held c ≤ 2 := Nat.le_of_ble_eq_true h

/-! ## The terms that actually happened

Terms under this Constitution begin at the elections of 1996, 2000, 2004, 2008, 2012,
2018 and 2024; the next two would begin in 2030 and 2036. The 2008 amendment made the
term six years for a President elected after it came into force, so terms from 2012 on
last six years. -/

def starts : List Nat := [1996, 2000, 2004, 2008, 2012, 2018, 2024, 2030, 2036, 2042]
def lengths : List Nat := [4, 4, 4, 4, 6, 6, 6, 6, 6, 6]

/-- Years in office over the terms a career holds. -/
def years (c : Career) : Nat := ((c.zip lengths).filter (·.1)).foldl (fun s p => s + p.2) 0

/-- The term running on 4 July 2020, when the amendment came into force: the one begun in 2018. -/
def running2020 : Nat := 5

/-- Vladimir Putin: 2000, 2004, 2012, 2018, 2024. -/
def putin : Career := [false, true, true, false, true, true, true]
/-- Dmitry Medvedev: 2008. -/
def medvedev : Career := [false, false, false, true]

/-- The 2024 term was the third in a row (2012, 2018, 2024): the 1993 text would have barred it. -/
theorem barred_by_1993 : inARow putin = false := by decide
/-- So would the 2020 text without part 3.1: it is the fifth term. -/
theorem barred_by_two_terms : atMostTwo putin = false := by decide
/-- Part 3.1 allows it. -/
theorem allowed_by_reset : withReset running2020 putin = true := by decide

/-- A further term from 2030 is allowed too. -/
theorem allowed_2030 : withReset running2020 (putin ++ [true]) = true := by decide
/-- One from 2036 is not. -/
theorem barred_2036 : withReset running2020 (putin ++ [true, true]) = false := by decide

/-- If every allowed term is served, that is 32 years as President, to 2036. -/
theorem thirty_two_years : years (putin ++ [true]) = 32 ∧ starts[7]! + lengths[7]! = 2036 := by decide

/-- Anyone else elected today: two terms, twelve years. -/
theorem twelve_years : years [false, false, false, false, false, false, true, true] = 12 := by decide

/-- Part 3.1 is not only about the incumbent. "Held or holds" covers a former President too:
Dmitry Medvedev, with one term behind him, could seek two more, where part 3 alone gives one. -/
theorem medvedev_reset : withReset running2020 (medvedev ++ [false, false, true, true]) = true ∧
    atMostTwo (medvedev ++ [false, false, true, true]) = false := by decide

end Zakon.Terms
