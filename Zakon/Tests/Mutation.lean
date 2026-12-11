import Zakon.Const
/-!
# Does the checker catch mistakes?

A checker that accepts everything would also accept the truth. So every edit in the history
is broken on purpose, in four ways, and the article is replayed again:

* left out;
* moved one byte along (a new article starts one byte late);
* with one byte of the words it removes changed (or of the words it inserts, if it removes none);
* made twice.

`caught` says that every one of these broken histories fails to reach today's text.
-/
namespace Zakon

def Op.shift : Op → Op
  | .splice i o n => .splice (i + 1) o n
  | .create n => .create ⟨n.len - 1, n.code / 256⟩
  | .omit => .omit

def Text.typo (t : Text) : Text := ⟨t.len, t.code ^^^ 1⟩

def Op.typo : Op → Op
  | .splice i o n => bif Nat.beq o.len 0 then .splice i o n.typo else .splice i o.typo n
  | .create n => .create n.typo
  | .omit => .omit

def Edit.mapOp (e : Edit) (f : Op → Op) : Edit := { e with op := f e.op }

def Article.mutants (a : Article) : List Article :=
  (List.range a.edits.length).flatMap fun k =>
    let pre := a.edits.take k
    let post := a.edits.drop (k + 1)
    match a.edits[k]? with
    | none => []
    | some e =>
      [pre ++ post, pre ++ e.mapOp Op.shift :: post, pre ++ e.mapOp Op.typo :: post, pre ++ e :: e :: post].map
        (fun es => { a with edits := es })

def mutants : List Article := constitution.flatMap Article.mutants

theorem mutant_count : mutants.length = 4 * (constitution.map (·.edits.length)).sum := by decide +kernel

/-- **Every broken history is rejected.** -/
theorem caught : mutants.all (fun m => !m.ok) = true := by decide +kernel

end Zakon
