import Zakon.Kernel.Cite
/-!
# Writing an amendment

Russian amendment laws are written as exact instructions: «в части 1 статьи 81 слова
"шесть лет" заменить словами "четыре года"». The language below uses the same words.

    поправка FourYears "О сроке полномочий Президента" от 20270101
      пункт "1" в a81 часть "1" слова "шесть лет" заменить словами "четыре года"
      пункт "2" в a81 часть "3.1" признать утратившей силу
      пункт "3" в a95 после слов "Совет Федерации" дополнить словами "..."
      пункт "4" в a96 часть "1" изложить "1. ..."
      пункт "5" a82 дополнить "3. ..."
      пункт "6" a92_1 изложить "..."
      пункт "7" дополнить статьей a96_1 "..."
      пункт "8" a127 признать утратившей силу

Each instruction applies to the text the earlier ones left. If its words are not there,
or are there twice, the amendment does not compile and the error says where. The
amendment becomes a namespace: inside `FourYears`, `a81` is article 81 as amended, and
`FourYears.fits` is a theorem that every instruction fits.
-/
open Lean Elab Command Meta Term

namespace Zakon

/-- The day an unamended question is asked about. -/
def now : Day := 20261201

def Article.amend (a : Article) (es : List Edit) : Article :=
  { a with edits := a.edits ++ es, today := (replay (a.edits ++ es) 0 a.adopted).getD none }

def Article.fresh (id : String) (chapter : Nat) : Article := { id, chapter, adopted := none, edits := [], today := none }

structure BillRecord where
  name : Name
  title : String
  day : Nat
  /-- point, article, words out, words in -/
  steps : Array (String × Name × String × String)
  changed : Array Name
  deriving Inhabited

initialize billExt : SimplePersistentEnvExtension BillRecord (Array BillRecord) ←
  registerSimplePersistentEnvExtension { addEntryFn := Array.push, addImportedFn := fun xs => xs.foldl (· ++ ·) #[] }

declare_syntax_cat billStep
syntax "в " ident (" часть " str)? " слова " str " заменить " " словами " str : billStep
syntax "в " ident (" часть " str)? " слова " str " исключить" : billStep
syntax "в " ident (" часть " str)? " после " " слов " str " дополнить " " словами " str : billStep
syntax "в " ident " часть " str " изложить " str : billStep
syntax "в " ident " часть " str " признать " " утратившей " " силу" : billStep
syntax ident " дополнить " str : billStep
syntax ident " изложить " str : billStep
syntax ident " признать " " утратившей " " силу" : billStep
syntax "дополнить " " статьей " ident str : billStep
syntax billPoint := "пункт " str billStep
syntax (docComment)? "поправка " ident str " от " num (ppLine billPoint)+ : command

def occurrences (h n : ByteArray) (lo hi : Nat) : Array Nat := Id.run do
  let mut out := #[]
  if n.size = 0 || hi < lo + n.size then return out
  for i in [lo:hi + 1 - n.size] do
    let mut ok := true
    for j in [0:n.size] do
      if h.get! (i + j) != n.get! j then ok := false; break
    if ok then out := out.push i
  return out

def utf8 (b : ByteArray) (i j : Nat) : String := (String.fromUTF8? (b.extract i j)).getD ""

/-- Byte ranges of the lines of a text. -/
def lineSpans (b : ByteArray) : Array (Nat × Nat) := Id.run do
  let mut out := #[]
  let mut s := 0
  for i in [0:b.size] do
    if b.get! i == 10 then out := out.push (s, i); s := i + 1
  out.push (s, b.size)

def isPartLine (b : ByteArray) (sp : Nat × Nat) : Option String :=
  let l := utf8 b sp.1 sp.2
  match l.splitOn ". " with
  | lab :: _ :: _ => if !lab.isEmpty && lab.all (fun c => c.isDigit || c == '.') && (lab.get 0).isDigit then some lab else none
  | _ => none

/-- Where part `p` of an article stands: from its first line to the line before the next part. -/
def partSpan (b : ByteArray) (p : String) : Option (Nat × Nat) := Id.run do
  let ls := lineSpans b
  let mut start : Option Nat := none
  for i in [0:ls.size] do
    if isPartLine b ls[i]! == some p then start := some i
  let some i := start | return none
  let mut j := ls.size
  for k in [i + 1:ls.size] do
    if (isPartLine b ls[k]!).isSome && j == ls.size then j := k
  return some (ls[i]!.1, ls[j - 1]!.2)

def strip (s : String) : String :=
  String.ofList ((s.toList.dropWhile Char.isWhitespace).reverse.dropWhile Char.isWhitespace).reverse

structure BillState where
  text : Std.HashMap Name (Option String) := {}
  ops : Std.HashMap Name (Array (TSyntax `term)) := {}
  order : Array Name := #[]
  fresh : Array Name := #[]
  steps : Array (String × Name × String × String) := #[]
  quoted : String := ""

elab_rules : command
  | `($[$doc:docComment]? поправка $b $title от $day $[пункт $secs $ss]*) => do
    let d := day.getNat
    let lawId := mkIdent (b.getId ++ `law)
    let mut st : BillState := {}
    let load (a : Ident) (st : BillState) : CommandElabM (Option String × BillState) := do
      let key := a.getId
      if let some t := st.text[key]? then return (t, st)
      let t ← liftTermElabM do
        let e ← elabTermEnsuringType a (mkConst ``Article)
        evalWords (← instantiateMVars e) (mkNatLit d)
      return (t, { st with text := st.text.insert key t, order := st.order.push key })
    let edit (sec : TSyntax `str) (place : String) (key : Name) (t : String) (i : Nat) (old new' : String) (st : BillState) :
        CommandElabM BillState := do
      let q := (mkText st.quoted).fold.len
      let op ← `(Edit.mk $lawId $sec $(quote place) $(quote d) (Op.splice $(quote i) (txt!$(quote old)) (txt!$(quote new'))) (some $(quote q)))
      let b := t.toUTF8
      let t' := utf8 b 0 i ++ new' ++ utf8 b (i + old.utf8ByteSize) b.size
      return { st with text := st.text.insert key (some t'), ops := st.ops.insert key ((st.ops.getD key #[]).push op),
                       steps := st.steps.push (sec.getString, key, old, new'), quoted := st.quoted ++ strip new' ++ "\n" }
    let region (a : Ident) (t : String) (p : Option (TSyntax `str)) : CommandElabM (Nat × Nat) := do
      let b := t.toUTF8
      match p with
      | none => return (0, b.size)
      | some p => match partSpan b p.getString with
        | some r => return r
        | none => throwErrorAt p "article {a.getId} has no part {p.getString} on that day. It reads:\n{t}"
    let locate (a : Ident) (t : String) (p : Option (TSyntax `str)) (q : TSyntax `str) : CommandElabM Nat := do
      let (lo, hi) ← region a t p
      match occurrences t.toUTF8 q.getString.toUTF8 lo hi with
      | #[i] => return i
      | #[] => throwErrorAt q "these words are not in article {a.getId} there on that day. It reads:\n{utf8 t.toUTF8 lo hi}"
      | is => throwErrorAt q "these words stand {is.size} times there; quote more of them"
    let placeOf (p : Option (TSyntax `str)) : String := match p with | some p => s!"ч. {p.getString}" | none => ""
    for sec in secs, s in ss do
      match s with
      | `(billStep| в $a $[часть $p]? слова $old заменить словами $new) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        let i ← locate a t p old
        st ← edit sec (placeOf p) a.getId t i old.getString new.getString st'
      | `(billStep| в $a $[часть $p]? слова $old исключить) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        let i ← locate a t p old
        let b := t.toUTF8
        let o := old.getString
        let (i, o) := if b.get! (i + o.utf8ByteSize) == 32 then (i, o ++ " ")
          else if i > 0 && b.get! (i - 1) == 32 then (i - 1, " " ++ o) else (i, o)
        st ← edit sec (placeOf p) a.getId t i o "" st'
      | `(billStep| в $a $[часть $p]? после слов $w дополнить словами $new) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        let i ← locate a t p w
        st ← edit sec (placeOf p) a.getId t (i + w.getString.utf8ByteSize) "" (" " ++ new.getString) st'
      | `(billStep| в $a часть $p изложить $new) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        let (lo, hi) ← region a t (some p)
        st ← edit sec (placeOf (some p)) a.getId t lo (utf8 t.toUTF8 lo hi) new.getString st'
      | `(billStep| в $a часть $p признать утратившей силу) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        let (lo, hi) ← region a t (some p)
        let b := t.toUTF8
        let (lo, hi) := if hi < b.size then (lo, hi + 1) else if lo > 0 then (lo - 1, hi) else (lo, hi)
        st ← edit sec (placeOf (some p)) a.getId t lo (utf8 b lo hi) "" st'
      | `(billStep| $a:ident дополнить $new) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        st ← edit sec "" a.getId t t.utf8ByteSize "" ("\n" ++ new.getString) st'
      | `(billStep| $a:ident изложить $new) =>
        let (some t, st') ← load a st | throwErrorAt a "no such article on that day"
        st ← edit sec "" a.getId t 0 t new.getString st'
      | `(billStep| $a:ident признать утратившей силу) =>
        let (some _, st') ← load a st | throwErrorAt a "no such article on that day"
        let op ← `(Edit.mk $lawId $sec "" $(quote d) Op.omit none)
        st := { st' with text := st'.text.insert a.getId none, ops := st'.ops.insert a.getId ((st'.ops.getD a.getId #[]).push op),
                         steps := st'.steps.push (sec.getString, a.getId, "(the whole article)", "") }
      | `(billStep| дополнить статьей $a $new) =>
        if st.text.contains a.getId then throwErrorAt a "this article already exists"
        let op ← `(Edit.mk $lawId $sec "" $(quote d) (Op.create (txt!$new)) (some $(quote (mkText st.quoted).fold.len)))
        st := { st with text := st.text.insert a.getId (some new.getString), ops := st.ops.insert a.getId #[op],
                        order := st.order.push a.getId, fresh := st.fresh.push a.getId,
                        steps := st.steps.push (sec.getString, a.getId, "", new.getString), quoted := st.quoted ++ strip new.getString ++ "\n" }
      | _ => throwUnsupportedSyntax
    let words := (mkText st.quoted).fold
    let idLit := quote b.getId.toString
    let wl := quote words.len
    let wc := quote words.code
    elabCommand (← `(def $lawId : Law := Law.mk $idLit .amendment $title $day $day (Text.mk $wl $wc)))
    for key in st.order do
      let ops := st.ops.getD key #[]
      let target := mkIdent (b.getId ++ key)
      let list ← `([$ops,*])
      if st.fresh.contains key then
        let s := String.ofList (key.toString.toList.drop 1)
        let base := (s.splitOn "_").headD s
        let ch := if base.toNat! ≤ 16 then 1 else if base.toNat! ≤ 64 then 2 else if base.toNat! ≤ 79 then 3
          else if base.toNat! ≤ 93 then 4 else if base.toNat! ≤ 109 then 5 else if base.toNat! ≤ 117 then 6
          else if base.toNat! ≤ 129 then 7 else if base.toNat! ≤ 133 then 8 else 9
        let idLit := quote (s.replace "_" ".")
        let chLit := quote ch
        elabCommand (← `(def $target : Article := Article.amend (Article.fresh $idLit $chLit) $list))
      else
        let full ← liftCoreM <| realizeGlobalConstNoOverload (mkIdent key)
        let src := mkCIdent full
        elabCommand (← `(def $target : Article := Article.amend $src $list))
    let arts ← st.order.mapM fun k => `($(mkIdent (b.getId ++ k)))
    let fits := mkIdent (b.getId ++ `fits)
    let nowId := mkIdent (b.getId ++ `now)
    elabCommand (← `($[$doc:docComment]? theorem $fits : [$arts,*].all (fun a => Article.ok a && a.edits.all (fun e => !Nat.beq e.day $day || e.op == .omit || e.quoted)) = true := by decide +kernel))
    elabCommand (← `(def $nowId : Day := $day))
    modifyEnv (billExt.addEntry · { name := (← getCurrNamespace) ++ b.getId, title := title.getString, day := d, steps := st.steps, changed := st.order })

end Zakon
