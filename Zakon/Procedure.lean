import Zakon.Const
/-!
# Each change came by the road the Constitution gives it

Article 135 closes chapters 1, 2 and 9 to the Federal Assembly. Article 136 gives chapters
3 to 8 to Laws on Amendment. Article 137 gives article 65, the list of subjects, to federal
constitutional laws on admitting or forming a subject and to decrees entering a new name.
Every edit records the instrument that made it, so the kernel can check that each kind of
instrument stayed on its own ground.
-/
namespace Zakon

/-- Nothing has ever changed chapters 1, 2 or 9, the preamble or Section Two. -/
theorem closed_chapters : (opening ++ ch1 ++ ch2 ++ ch9 ++ transitional).all Article.untouched = true := by decide +kernel

/-- Every Law on Amendment changed only chapters 3 to 8. -/
theorem amendments_in_3_to_8 :
    constitution.all (fun a => a.edits.all (fun e => e.law.kind != .amendment || (Nat.ble 3 a.chapter && Nat.ble a.chapter 8))) = true := by
  decide +kernel

/-- Every decree and every law on admitting or forming a subject changed only article 65. -/
theorem article_137_only_65 :
    constitution.all (fun a => a.edits.all (fun e => e.law.kind == .amendment || a.id == "65")) = true := by
  decide +kernel

/-- And no Law on Amendment ever changed article 65. -/
theorem article_65_only_by_137 : a65.edits.all (fun e => e.law.kind != .amendment) = true := by decide +kernel

end Zakon
