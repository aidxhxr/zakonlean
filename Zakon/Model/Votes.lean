import Zakon.Model.Subjects
import Zakon.Kernel.Cite
/-!
# Did each Law on Amendment clear its thresholds?

Article 136 sends amendments to chapters 3 to 8 through the procedure for a federal
constitutional law (article 108 part 2): two thirds of all deputies of the State Duma and
three quarters of all members of the Federation Council. Then two thirds of the subjects'
legislatures must approve.

The denominators come from the text, not from the record: 450 deputies (article 95), two
senators for each subject counted from article 65 on the day of the Council's vote, and
two thirds of the subjects counted from article 65 on the day the Federation Council
established that the legislatures had approved.
The votes are from the stenograms of the State Duma and the records of the Federation
Council (data/procedure.json).
-/
namespace Zakon.Votes

cite duma_450 : a95 at 19931225 says "Государственная Дума состоит из 450 депутатов."
cite duma_450_today : a95 at 20200704 says "Государственная Дума состоит из 450 депутатов."
cite thresholds_1993 : a108 at 19931225 says "не менее трех четвертей голосов от общего числа членов Совета Федерации и не менее двух третей голосов от общего числа депутатов Государственной Думы"
cite two_per_subject : a95 at 19931225 says "по два представителя от каждого субъекта Российской Федерации"
cite subjects_ratify : a136 at 19931225 says "после их одобрения органами законодательной власти не менее чем двух третей субъектов Российской Федерации"

structure Passage where
  law : Law
  dumaFor : Nat
  councilDay : Day
  councilFor : Nat
  regionsDay : Day
  approved : Nat

def deputies : Nat := 450

def Passage.council (p : Passage) : Nat := 2 * subjectsOn p.councilDay
def Passage.regions (p : Passage) : Nat := subjectsOn p.regionsDay

def Passage.dumaOk (p : Passage) : Bool := Nat.ble (2 * deputies) (3 * p.dumaFor)
def Passage.councilOk (p : Passage) : Bool := Nat.ble (3 * p.council) (4 * p.councilFor)
def Passage.regionsOk (p : Passage) : Bool := Nat.ble (2 * p.regions) (3 * p.approved) && Nat.ble p.approved p.regions

def passages : List Passage := [
  ⟨law2008_6fkz, 392, 20081126, 145, 20081222, 83⟩,
  ⟨law2008_7fkz, 449, 20081126, 143, 20081222, 83⟩,
  ⟨law2014_2fkz, 346, 20131127, 148, 20140129, 83⟩,
  ⟨law2014_11fkz, 345, 20140528, 137, 20140709, 85⟩,
  ⟨law2020_1fkz, 383, 20200311, 160, 20200314, 85⟩]

/-- Every Law on Amendment cleared all three thresholds. -/
theorem all_passed : passages.all (fun p => p.dumaOk && p.councilOk && p.regionsOk) = true := by decide +kernel

/-- The Federation Council's size, from article 65: 166 in 2008 and 2013, 170 in 2014 and 2020. -/
theorem council_sizes : passages.map Passage.council = [166, 166, 166, 170, 170] := by decide +kernel

/-- The closest call: 137 of 170 senators for the 2014 law on the Council itself, where 128 were needed. -/
theorem closest : passages.map (fun p => p.councilFor * 1000 / p.council) = [873, 861, 891, 805, 941] := by decide +kernel

/-- The per-deputy records on vote.duma.gov.ru show one vote fewer than the totals announced in
the chamber for the 2013 and 2014 laws. The outcome is the same either way. -/
theorem either_count : (passages.drop 2 |>.take 2).all (fun p => ({ p with dumaFor := p.dumaFor - 1 } : Passage).dumaOk) = true := by
  decide +kernel

/-! ## The 2020 vote

Article 136 asks for no popular vote. The 2020 law added one for itself, in its own
article 3: its changes took effect only if more than half of those taking part approved.
That is a lower bar than the one article 135 sets for adopting a new Constitution by
nationwide vote, which also needs more than half of all voters to take part. The 2020 vote
cleared both. -/

theorem no_vote_in_136 : a136.speaks 20200314 txt!"голосовани" = false := by decide +kernel

theorem law_asks_a_vote : law2020_1fkz.words.has 128881
    (txt!"считаются одобренными, если за них проголосовало более половины граждан Российской Федерации, принявших участие в общероссийском голосовании").fold = true := by
  decide +kernel

cite double_majority : a135 at 19931225 says "если за нее проголосовало более половины избирателей, принявших участие в голосовании, при условии, что в нем приняло участие более половины избирателей"

def electors : Nat := 109190337
def participants : Nat := 74114217
def yes : Nat := 57747288

theorem cleared_its_own_bar : 2 * yes > participants := by decide
theorem cleared_135s_bar_too : 2 * yes > participants ∧ 2 * participants > electors := by decide

end Zakon.Votes
