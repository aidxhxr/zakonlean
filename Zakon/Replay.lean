import Zakon.Const
/-!
# The history replays

For every unit of the Constitution, the text of 1993 and the edits made since, applied in
order, give today's text byte for byte. Each edit had to find the exact bytes it removes.
Each check is one `decide`, run by Lean's kernel.
-/
namespace Zakon

theorem opening_ok : opening.all Article.ok = true := by decide +kernel
theorem ch1_ok : ch1.all Article.ok = true := by decide +kernel
theorem ch2_ok : ch2.all Article.ok = true := by decide +kernel
theorem ch3_ok : ch3.all Article.ok = true := by decide +kernel
theorem ch4_ok : ch4.all Article.ok = true := by decide +kernel
theorem ch5_ok : ch5.all Article.ok = true := by decide +kernel
theorem ch6_ok : ch6.all Article.ok = true := by decide +kernel
theorem ch7_ok : ch7.all Article.ok = true := by decide +kernel
theorem ch8_ok : ch8.all Article.ok = true := by decide +kernel
theorem ch9_ok : ch9.all Article.ok = true := by decide +kernel
theorem transitional_ok : transitional.all Article.ok = true := by decide +kernel

/-- Every word an edit put in stands, letter for letter, in the instrument that made it. -/
theorem all_quoted : constitution.all (fun a => a.edits.all (fun e => e.strikes || e.op == .omit || e.quoted)) = true := by
  decide +kernel

end Zakon
