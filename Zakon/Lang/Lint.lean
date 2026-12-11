import Zakon.Lang.Test
import Zakon.Const
import Zakon.Model.Subjects
/-!
# Which procedure does an amendment need?

The Constitution gives three ways to change its text, and which one applies depends only on
where the change falls. `#lint FourYears` reads the amendment and says:

* chapters 1, 2 or 9: the Federal Assembly cannot do it at all (article 135). It takes a
  Constitutional Assembly, convened under a federal constitutional law that has never
  been adopted;
* article 65 alone: a federal constitutional law on admitting or forming a subject, or a
  decree for a new name (article 137);
* anything else in chapters 3 to 8: a Law on Amendment (article 136), with two thirds of
  all deputies of the State Duma and three quarters of all members of the Federation
  Council (article 108 part 2), and then the legislatures of two thirds of the subjects.
  How many subjects that is, it counts from article 65 on the amendment's day.

It also reports words an amendment replaces that still stand in articles it leaves alone.
-/
open Lean Elab Command Meta Term

namespace Zakon

unsafe def evalNatUnsafe (e : Expr) : MetaM Nat := evalExpr Nat (mkConst ``Nat) e
@[implemented_by evalNatUnsafe] opaque evalNat (e : Expr) : MetaM Nat

def wordsOn (d : Day) : List (String × String) :=
  constitution.filterMap (fun a => (a.on d).map (fun t => (a.id, t.words)))

unsafe def evalWordsOnUnsafe (d : Nat) : MetaM (List (String × String)) :=
  evalExpr (List (String × String))
    (mkApp (mkConst ``List [0]) (mkApp2 (mkConst ``Prod [0, 0]) (mkConst ``String) (mkConst ``String)))
    (mkApp (mkConst ``wordsOn) (mkNatLit d))
@[implemented_by evalWordsOnUnsafe] opaque evalWordsOn (d : Nat) : MetaM (List (String × String))

unsafe def evalStrUnsafe (e : Expr) : MetaM String := evalExpr String (mkConst ``String) e
@[implemented_by evalStrUnsafe] opaque evalStr (e : Expr) : MetaM String

def chapterName : Nat → String
  | 0 => "the preamble" | 10 => "Section Two" | n => s!"chapter {n}"

elab "#lint " b:ident : command => do
  let r ← findBill b
  let mut chs : Array (String × Nat) := #[]
  for k in r.changed do
    let full := r.name ++ k
    let ch ← liftTermElabM do evalNat (← mkAppM ``Article.chapter #[mkConst full])
    let id ← liftTermElabM do evalStr (← mkAppM ``Article.id #[mkConst full])
    chs := chs.push (id, ch)
  let touched := chs.map (fun (a, c) => s!"article {a} ({chapterName c})")
  let protectedHit := chs.filter (fun (_, c) => c == 1 || c == 2 || c == 9 || c == 0 || c == 10)
  let n ← liftTermElabM do evalNat (mkApp (mkConst ``subjectsOn) (mkNatLit r.day))
  let proc :=
    if !protectedHit.isEmpty then
      s!"Article 135. The Federal Assembly cannot revise {String.intercalate ", " (protectedHit.toList.map (fun (a, c) => s!"article {a} ({chapterName c})"))}. " ++
      "It would take a Constitutional Assembly, convened under a federal constitutional law that has never been adopted, " ++
      "then either that Assembly by two thirds of its members or a nationwide vote."
    else if chs.all (fun (a, _) => a == "65") then
      "Article 137. Article 65 changes by a federal constitutional law admitting or forming a subject, or by a decree entering a new name."
    else
      s!"Article 136. A Law on Amendment: at least 300 of the 450 deputies of the State Duma, at least three quarters of all members " ++
      s!"of the Federation Council, then approval by the legislatures of at least {twoThirds n} of the {n} subjects listed in article 65 on that day."
  let mut left : Array String := #[]
  let all ← liftTermElabM do evalWordsOn r.day
  let ids := chs.map (·.1)
  for (sec, _, old, new') in r.steps do
    if old.length < 6 || new'.isEmpty || old.contains '\n' then continue
    for (id, w) in all do
      if ids.contains id then continue
      if (w.splitOn old).length > 1 then left := left.push s!"point {sec} replaces «{old}», but article {id} still says it"
  let msg := s!"{r.title}\nChanges: {String.intercalate ", " touched.toList}\nProcedure: {proc}" ++
    (if left.isEmpty then "" else "\nLeft behind:\n  " ++ String.intercalate "\n  " left.toList)
  logInfo msg

end Zakon
